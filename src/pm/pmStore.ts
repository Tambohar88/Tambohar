import { useSyncExternalStore } from 'react'
import { contentType, deriveStatus } from './catalog'
import { DEPT_ORDER, deptById } from './departments'
import { buildPrompt } from './ai/prompt'
import { textProvider } from './ai/registry'
import { AIError } from './ai/types'
import { connectRepository } from './storage'
import { fitResultDoc, newId, type ProjectRepository, type RepoInfo } from './storage/types'
import type { ResearchCategory, ResearchRequest } from './research/types'
import { isScriptProject, settingsOf, targetRange, durationLabel, style as scriptStyle } from './script/catalog'
import { buildScriptPrompt, SECTION_LABEL } from './script/prompt'
import { parseScript } from './script/parse'
import { estimateVO, mmss } from './script/estimate'
import { scriptToText } from './script/toText'
import type { ScriptDoc, ScriptSettings, SectionKey } from './script/types'
import { isVisualProject, visualSettingsOf } from './visual/catalog'
import { sceneSlots } from './visual/scenes'
import { buildVisualPrompt, type VisualScope } from './visual/prompt'
import { parseStoryboard } from './visual/parse'
import { storyboardToText } from './visual/toText'
import type { SceneSlot, Storyboard, VisualSettings } from './visual/types'
import { referenceVersion } from './ai/prompt'
import { normalizeResult } from './research/validate'
import { researchToText } from './research/toText'
import type { AudioSettings, ProductionJob, VideoPlan, VoSegment } from './production/types'
import { normalizeProdResult, resultSummary, sanitizeSettings } from './production/build'
import { deleteAsset } from './production/media'
import type { ContentTypeId, DeptId, HistoryEntry, PlatformId, Project, ProjectStatus, ResultDoc, ResultVersion, Task, TaskStatus } from './types'

/**
 * STEP 7 – state & aksi AI Project Manager.
 * Semua perubahan ditulis ke backend (repo) secara optimistik; langganan realtime dari backend
 * menjadi sumber kebenaran (data tetap ada setelah halaman ditutup / dibuka di perangkat lain).
 */
export type PMView = 'dashboard' | 'create' | 'edit' | 'project'

export interface RunningJob {
  text: string
  startedAt: number
  revision: boolean
}

export interface PMState {
  open: boolean
  view: PMView
  tab: 'projects' | 'research' | 'production' | 'integrations'
  /** STEP 11: pekerjaan produksi audio/video */
  production: ProductionJob[]
  prodView: { id?: string }
  /** STEP 8: Departemen Riset */
  research: ResearchRequest[]
  researchView: { mode: 'list' | 'create' | 'detail'; id?: string; prefill?: Partial<ResearchInput> }
  activeId: string | null
  filter: ProjectStatus | 'all'
  query: string
  repo: RepoInfo | null
  repoState: 'connecting' | 'ready' | 'slow' | 'error'
  repoError: string | null
  warning: string | null
  projects: Project[]
  results: Partial<Record<DeptId, ResultDoc>>
  resultsFor: string | null
  resultsLoaded: boolean
  /** pekerjaan AI yang sedang berjalan di tab ini, kunci `${projectId}:${dept}` */
  running: Record<string, RunningJob>
  pendingWrites: number
  notice: { text: string; kind: 'ok' | 'err'; at: number } | null
}

let state: PMState = {
  open: false,
  view: 'dashboard',
  tab: 'projects',
  research: [],
  researchView: { mode: 'list' },
  production: [],
  prodView: {},
  activeId: null,
  filter: 'all',
  query: '',
  repo: null,
  repoState: 'connecting',
  repoError: null,
  warning: null,
  projects: [],
  results: {},
  resultsFor: null,
  resultsLoaded: false,
  running: {},
  pendingWrites: 0,
  notice: null,
}
const subs = new Set<() => void>()
export const pm = {
  get: () => state,
  set(patch: Partial<PMState>) {
    state = { ...state, ...patch }
    subs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => void subs.delete(f)
  },
}
export function usePM<T>(sel: (s: PMState) => T): T {
  return useSyncExternalStore(pm.subscribe, () => sel(state), () => sel(state))
}

const jobKey = (projectId: string, dept: DeptId) => projectId + ':' + dept
const controllers = new Map<string, AbortController>()
const HISTORY_MAX = 200

export function notify(text: string, kind: 'ok' | 'err' = 'ok') {
  pm.set({ notice: { text, kind, at: Date.now() } })
}

// ---------------------------------------------------------------- backend
let repo: ProjectRepository | null = null
let unsubResults: (() => void) | null = null
let connecting: Promise<void> | null = null

const sortProjects = (list: Project[]) => [...list].sort((a, b) => b.updatedAt - a.updatedAt)

export function connectPM(): Promise<void> {
  if (connecting) return connecting
  connecting = (async () => {
    pm.set({ repoState: 'connecting' })
    const { repo: r, warning } = await connectRepository()
    repo = r
    pm.set({ repo: { kind: r.kind, label: r.label, detail: r.detail }, warning: warning ?? null })
    // batas waktu muat 10 dtk (database bisa tak terjangkau tanpa error)
    const slow = window.setTimeout(() => pm.get().repoState === 'connecting' && pm.set({ repoState: 'slow' }), 10_000)
    // langganan daftar proyek hidup selama aplikasi terbuka
    r.subscribeProjects(
      (list) => {
        window.clearTimeout(slow)
        pm.set({ projects: sortProjects(list), repoState: 'ready', repoError: null })
      },
      (msg) => {
        window.clearTimeout(slow)
        pm.set({ repoState: 'error', repoError: msg })
      },
    )
    r.subscribeResearch(
      (items) => pm.set({ research: [...items].sort((a, b) => b.createdAt - a.createdAt) }),
      (msg) => notify(msg, 'err'),
    )
    r.subscribeProduction(
      (items) => pm.set({ production: [...items].sort((a, b) => b.createdAt - a.createdAt) }),
      (msg) => notify(msg, 'err'),
    )
    watchResults()
  })()
  return connecting
}

function watchResults() {
  const id = state.activeId
  if (!repo || state.resultsFor === id) return
  unsubResults?.()
  unsubResults = null
  pm.set({ results: {}, resultsFor: id, resultsLoaded: false })
  if (!id) return
  unsubResults = repo.subscribeResults(
    id,
    (docs) => {
      if (pm.get().resultsFor !== id) return
      const map: Partial<Record<DeptId, ResultDoc>> = {}
      for (const d of docs) if (d && d.dept && Array.isArray(d.versions)) map[d.dept] = d
      pm.set({ results: map, resultsLoaded: true })
    },
    (msg) => notify(msg, 'err'),
  )
}

async function write(fn: (r: ProjectRepository) => Promise<void>) {
  if (!repo) throw new Error('Backend belum terhubung.')
  pm.set({ pendingWrites: state.pendingWrites + 1 })
  try {
    await fn(repo)
  } catch (e) {
    notify((e as Error).message || 'Gagal menyimpan.', 'err')
    throw e
  } finally {
    pm.set({ pendingWrites: Math.max(0, state.pendingWrites - 1) })
  }
}

const findProject = (id: string) => state.projects.find((p) => p.id === id) ?? null

/** ubah proyek (salinan), hitung ulang status, simpan optimistik + ke backend */
async function mutate(id: string, fn: (p: Project) => void, entry?: Omit<HistoryEntry, 'at'>) {
  const cur = findProject(id)
  if (!cur) throw new Error('Proyek tidak ditemukan.')
  const p: Project = JSON.parse(JSON.stringify(cur))
  fn(p)
  const now = Date.now()
  p.updatedAt = now
  if (entry) p.history = [...p.history, { ...entry, at: now }].slice(-HISTORY_MAX)
  p.status = deriveStatus(p)
  pm.set({ projects: sortProjects(state.projects.map((x) => (x.id === id ? p : x))) })
  await write((r) => r.saveProject(p))
  return p
}

const task = (p: Project, dept: DeptId) => {
  const t = p.tasks.find((x) => x.dept === dept)
  if (!t) throw new Error('Departemen tidak ada di proyek ini.')
  return t
}

// ---------------------------------------------------------------- navigasi
export function openPM(projectId?: string) {
  pm.set({ open: true, ...(projectId ? { view: 'project' as PMView, activeId: projectId } : {}) })
  connectPM().then(watchResults)
}
export const closePM = () => pm.set({ open: false })
export function goDashboard() {
  pm.set({ view: 'dashboard' })
}
export function openProject(id: string) {
  pm.set({ view: 'project', activeId: id })
  watchResults()
}

// ---------------------------------------------------------------- proyek
export interface ProjectInput {
  name: string
  contentType: ContentTypeId
  platforms: PlatformId[]
  durationSec: number | null
  brief: string
  depts: DeptId[]
}

export function validateInput(i: ProjectInput): string | null {
  if (!i.name.trim()) return 'Nama proyek wajib diisi.'
  if (i.name.trim().length > 80) return 'Nama proyek maksimal 80 karakter.'
  if (!i.platforms.length) return 'Pilih minimal satu platform tujuan.'
  if (!i.depts.length) return 'Pilih minimal satu departemen.'
  const media = contentType(i.contentType).media
  if ((media === 'video' || media === 'audio') && (!i.durationSec || i.durationSec < 5 || i.durationSec > 4 * 3600))
    return 'Durasi harus antara 5 detik dan 4 jam.'
  if (i.brief.length > 4000) return 'Brief maksimal 4000 karakter.'
  return null
}

const newTask = (dept: DeptId, now: number): Task => ({ dept, status: 'pending', versions: 0, approvedV: null, updatedAt: now, lastError: null })

export async function createProject(i: ProjectInput): Promise<string> {
  const err = validateInput(i)
  if (err) throw new Error(err)
  const now = Date.now()
  const media = contentType(i.contentType).media
  const depts = DEPT_ORDER.filter((d) => i.depts.includes(d))
  const p: Project = {
    schema: 1,
    id: newId(),
    name: i.name.trim(),
    contentType: i.contentType,
    platforms: i.platforms,
    durationSec: media === 'video' || media === 'audio' ? i.durationSec : null,
    brief: i.brief.trim(),
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    status: 'pending',
    tasks: depts.map((d) => newTask(d, now)),
    history: [{ at: now, type: 'created', text: `Proyek dibuat · ${depts.length} departemen ditugaskan: ${depts.map((d) => deptById(d).name).join(', ')}` }],
  }
  pm.set({ projects: sortProjects([p, ...state.projects]) })
  await write((r) => r.saveProject(p))
  openProject(p.id)
  notify('Proyek "' + p.name + '" dibuat')
  return p.id
}

export async function updateProject(id: string, i: ProjectInput) {
  const err = validateInput(i)
  if (err) throw new Error(err)
  const media = contentType(i.contentType).media
  await mutate(
    id,
    (p) => {
      p.name = i.name.trim()
      p.contentType = i.contentType
      p.platforms = i.platforms
      p.durationSec = media === 'video' || media === 'audio' ? i.durationSec : null
      p.brief = i.brief.trim()
      const now = Date.now()
      // departemen baru ditambahkan; departemen yang sudah punya hasil tidak dihapus
      const keep = p.tasks.filter((t) => i.depts.includes(t.dept) || t.versions > 0)
      for (const d of i.depts) if (!keep.some((t) => t.dept === d)) keep.push(newTask(d, now))
      p.tasks = DEPT_ORDER.filter((d) => keep.some((t) => t.dept === d)).map((d) => keep.find((t) => t.dept === d)!)
    },
    { type: 'edited', text: 'Detail proyek diperbarui' },
  )
  openProject(id)
  notify('Perubahan proyek disimpan')
}

export async function deleteProject(id: string) {
  for (const [k, c] of controllers) if (k.startsWith(id + ':')) c.abort()
  pm.set({ projects: state.projects.filter((p) => p.id !== id), view: 'dashboard', activeId: null })
  watchResults()
  await write((r) => r.deleteProject(id))
  notify('Proyek dihapus')
}

export async function completeProject(id: string) {
  const p = findProject(id)
  if (!p || !p.tasks.every((t) => t.status === 'approved')) throw new Error('Semua tugas harus Approved sebelum proyek diselesaikan.')
  await mutate(id, (x) => (x.completedAt = Date.now()), { type: 'completed', text: 'Proyek ditandai selesai (Completed)' })
  notify('Proyek selesai 🎉')
}

export async function reopenProject(id: string) {
  await mutate(id, (x) => (x.completedAt = null), { type: 'reopened', text: 'Proyek dibuka kembali' })
}

// ---------------------------------------------------------------- hasil & revisi
async function addVersion(projectId: string, dept: DeptId, base: ResultDoc | undefined, v: Omit<ResultVersion, 'v'>, keep: number | null) {
  const versions = base?.versions ?? []
  const next = (versions.length ? versions[versions.length - 1].v : 0) + 1
  const doc = fitResultDoc({ dept, versions: [...versions, { ...v, v: next }] }, keep)
  if (state.resultsFor === projectId) pm.set({ results: { ...state.results, [dept]: doc } })
  await write((r) => r.saveResult(projectId, doc))
  return { next, count: doc.versions.length }
}

const latestDoc = (projectId: string, dept: DeptId, captured?: ResultDoc) =>
  (state.resultsFor === projectId ? state.results[dept] : undefined) ?? captured

export function isRunning(projectId: string, dept: DeptId) {
  return !!state.running[jobKey(projectId, dept)]
}

/** Jalankan departemen dengan AI (Claude). `note` = catatan revisi → versi baru dari versi terakhir. */
export async function runDept(projectId: string, dept: DeptId, note?: string, section: SectionKey | 'all' | VisualScope = 'all') {
  const key = jobKey(projectId, dept)
  if (state.running[key]) return
  const provider = textProvider()
  const st = provider?.status().state
  if (!provider || st === 'unavailable' || st === 'denied' || st === 'not-configured' || st === 'checking') {
    notify(provider?.status().detail ?? 'Penyedia AI belum tersedia.', 'err')
    return
  }
  const p = findProject(projectId)
  if (!p) return
  const before = task(p, dept)
  const prevStatus: TaskStatus = before.status === 'in_progress' ? (before.versions ? 'review' : 'pending') : before.status
  const captured = state.resultsFor === projectId ? state.results : {}
  const doc = captured[dept]
  const prev = doc?.versions[doc.versions.length - 1]
  const revision = note && prev ? { prev, note } : undefined
  // STEP 9: Departemen Naskah untuk video/audio → naskah terstruktur (JSON) + estimasi VO + cek fakta
  const scriptMode = dept === 'naskah' && isScriptProject(p)
  const ss = scriptMode ? settingsOf(p) : null
  // STEP 10: Produksi Visual untuk video → storyboard terstruktur dari naskah yang disetujui
  const visualMode = dept === 'visual' && isVisualProject(p)
  const vs = visualMode ? visualSettingsOf(p) : null
  let vctx: { slots: SceneSlot[]; scriptV: number } | null = null
  if (vs) {
    const ref = referenceVersion(p, captured.naskah)
    if (!ref?.script) {
      notify('Naskah terstruktur belum ada. Tulis & setujui naskah di Departemen Naskah dulu.', 'err')
      return
    }
    vctx = { slots: sceneSlots(ref.script, ref.scriptSettings ?? settingsOf(p), vs.clipSec), scriptV: ref.v }
  }
  const prompt = ss
    ? buildScriptPrompt(p, ss, captured.riset, revision && { ...revision, section: section as SectionKey | 'all' })
    : vs && vctx
      ? buildVisualPrompt(p, vs, vctx.slots, referenceVersion(p, captured.naskah)!.script!.title, revision && { ...revision, scope: section as VisualScope })
      : buildPrompt(p, dept, captured, revision)
  const noteText = revision && section !== 'all' ? `[${section in SECTION_LABEL ? SECTION_LABEL[section as SectionKey] : section === 'characters' ? 'Karakter & latar' : 'Adegan ' + section.split(':')[1]}] ${note}` : note

  const ctl = new AbortController()
  controllers.set(key, ctl)
  pm.set({ running: { ...state.running, [key]: { text: '', startedAt: Date.now(), revision: !!revision } } })
  const name = deptById(dept).name
  try {
    await mutate(
      projectId,
      (x) => {
        const t = task(x, dept)
        t.status = 'in_progress'
        t.lastError = null
        t.updatedAt = Date.now()
      },
      revision ? { type: 'revision', dept, text: `Revisi diminta ke AI: "${noteText!.slice(0, 140)}"` } : { type: 'run', dept, text: `${name} mulai dikerjakan oleh ${provider.name}` },
    )
    const res = await provider.run({
      prompt,
      signal: ctl.signal,
      onText: (text) => {
        const job = pm.get().running[key]
        if (job) pm.set({ running: { ...pm.get().running, [key]: { ...job, text } } })
      },
    })
    const approvedV = findProject(projectId)?.tasks.find((t) => t.dept === dept)?.approvedV ?? null
    let text = res.text
    let extra: Partial<ResultVersion> = {}
    let info = ''
    if (ss) {
      const sd = parseScript(res.text)
      if (sd) {
        const e = estimateVO(sd, ss)
        text = scriptToText(sd, ss, e)
        extra = { script: sd, scriptSettings: ss }
        info = ` · VO ± ${mmss(e.seconds)}`
      } else extra = { scriptError: 'Jawaban Claude tidak berformat naskah terstruktur – teks disimpan apa adanya. Coba "Buat ulang".' }
    }
    if (vs && vctx) {
      const sb = parseStoryboard(res.text, vctx.slots)
      if (sb) {
        text = storyboardToText(sb, vctx.slots, vs)
        extra = { storyboard: sb, visualSettings: vs, slots: vctx.slots, scriptV: vctx.scriptV }
        info = ` · ${vctx.slots.length} adegan, ${vctx.slots.reduce((a, x) => a + x.clips, 0)} klip`
      } else extra = { storyboardError: 'Jawaban Claude tidak berformat storyboard terstruktur – teks disimpan apa adanya. Coba "Buat ulang".', scriptV: vctx.scriptV }
    }
    const { next, count } = await addVersion(projectId, dept, latestDoc(projectId, dept, doc), {
      text,
      source: 'claude',
      createdAt: Date.now(),
      model: res.model,
      truncated: res.truncated || undefined,
      note: revision ? noteText : undefined,
      ...extra,
    }, approvedV)
    await mutate(
      projectId,
      (x) => {
        const t = task(x, dept)
        t.status = 'review'
        t.versions = count
        t.updatedAt = Date.now()
      },
      { type: 'result', dept, text: `Hasil v${next} tersimpan (${res.model})${info}${res.truncated ? ' · terpotong batas panjang' : ''} – menunggu review` },
    )
    notify(`${name}: hasil v${next} siap direview`)
  } catch (e) {
    const err = e as AIError
    const cancelled = err.code === 'cancelled'
    // hasil parsial tidak disimpan sebagai versi (bukan hasil lengkap)
    await mutate(
      projectId,
      (x) => {
        const t = task(x, dept)
        t.status = prevStatus
        t.lastError = cancelled ? null : err.message
        t.updatedAt = Date.now()
      },
      cancelled ? { type: 'error', dept, text: `${name}: proses dihentikan pengguna` } : { type: 'error', dept, text: `${name}: gagal – ${err.message}` },
    ).catch(() => {})
    if (!cancelled) notify(err.message || 'AI gagal.', 'err')
  } finally {
    controllers.delete(key)
    const r = { ...pm.get().running }
    delete r[key]
    pm.set({ running: r })
  }
}

export function stopDept(projectId: string, dept: DeptId) {
  controllers.get(jobKey(projectId, dept))?.abort()
}

/** hasil ditulis/diedit manual oleh pengguna → versi baru (sumber: manual) */
export async function saveManual(projectId: string, dept: DeptId, text: string, note?: string) {
  if (!text.trim()) throw new Error('Isi hasil tidak boleh kosong.')
  const p = findProject(projectId)
  if (!p) return
  const { next, count } = await addVersion(projectId, dept, latestDoc(projectId, dept), { text: text.trim(), source: 'manual', createdAt: Date.now(), note: note?.trim() || undefined }, task(p, dept).approvedV)
  await mutate(
    projectId,
    (x) => {
      const t = task(x, dept)
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'manual', dept, text: `${deptById(dept).name}: v${next} ditulis manual${note ? ` – ${note.slice(0, 100)}` : ''}` },
  )
  notify(`v${next} tersimpan`)
}

// ---------------------------------------------------------------- STEP 9 · Departemen Naskah
/** simpan pengaturan naskah (gaya, durasi, tempo) – durasi proyek ikut disesuaikan */
export async function setScriptSettings(projectId: string, ss: ScriptSettings) {
  const p = findProject(projectId)
  if (!p) return
  const before = settingsOf(p)
  if (JSON.stringify(before) === JSON.stringify(ss) && p.script) return
  await mutate(
    projectId,
    (x) => {
      x.script = ss
      x.durationSec = targetRange(ss).target
    },
    { type: 'edited', dept: 'naskah', text: `Pengaturan naskah: ${scriptStyle(ss.style).label} · ${durationLabel(ss)} · tempo ${ss.pace}` },
  )
}

/** simpan naskah yang diedit per bagian sebagai versi baru (estimasi VO dihitung ulang) */
export async function saveScript(projectId: string, sd: ScriptDoc, note?: string) {
  const p = findProject(projectId)
  if (!p) return
  const ss = settingsOf(p)
  const e = estimateVO(sd, ss)
  const { next, count } = await addVersion(
    projectId,
    'naskah',
    latestDoc(projectId, 'naskah'),
    { text: scriptToText(sd, ss, e), source: 'manual', createdAt: Date.now(), note: note?.trim() || undefined, script: sd, scriptSettings: ss },
    task(p, 'naskah').approvedV,
  )
  await mutate(
    projectId,
    (x) => {
      const t = task(x, 'naskah')
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'manual', dept: 'naskah', text: `Naskah v${next} diedit manual · VO ± ${mmss(e.seconds)}${note ? ` – ${note.slice(0, 100)}` : ''}` },
  )
  notify(`Naskah v${next} tersimpan`)
}

// ---------------------------------------------------------------- STEP 10 · Produksi Visual
export async function setVisualSettings(projectId: string, vs: VisualSettings) {
  const p = findProject(projectId)
  if (!p || JSON.stringify(visualSettingsOf(p)) === JSON.stringify(vs) && p.visual) return
  await mutate(projectId, (x) => (x.visual = vs), { type: 'edited', dept: 'visual', text: `Pengaturan visual: ${vs.style} · ${vs.aspect} · klip ${vs.clipSec} dtk` })
}

/** simpan storyboard yang diedit sebagai versi baru (adegan & durasi tetap dari versi asal) */
export async function saveStoryboard(projectId: string, sb: Storyboard, base: { slots: SceneSlot[]; vs: VisualSettings; scriptV?: number }, note?: string) {
  const p = findProject(projectId)
  if (!p) return
  const { next, count } = await addVersion(
    projectId,
    'visual',
    latestDoc(projectId, 'visual'),
    { text: storyboardToText(sb, base.slots, base.vs), source: 'manual', createdAt: Date.now(), note: note?.trim() || undefined, storyboard: sb, visualSettings: base.vs, slots: base.slots, scriptV: base.scriptV },
    task(p, 'visual').approvedV,
  )
  await mutate(
    projectId,
    (x) => {
      const t = task(x, 'visual')
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'manual', dept: 'visual', text: `Storyboard v${next} diedit manual${note ? ` – ${note.slice(0, 100)}` : ''}` },
  )
  notify(`Storyboard v${next} tersimpan`)
}

export async function approve(projectId: string, dept: DeptId, v: number) {
  await mutate(
    projectId,
    (x) => {
      const t = task(x, dept)
      t.status = 'approved'
      t.approvedV = v
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'approved', dept, text: `${deptById(dept).name}: v${v} disetujui` },
  )
  notify(`${deptById(dept).name}: v${v} Approved`)
}

export async function reopenTask(projectId: string, dept: DeptId) {
  await mutate(
    projectId,
    (x) => {
      const t = task(x, dept)
      t.status = t.versions ? 'review' : 'pending'
      t.updatedAt = Date.now()
      x.completedAt = null
    },
    { type: 'reopened', dept, text: `${deptById(dept).name}: dibuka kembali untuk revisi` },
  )
}

export async function restoreVersion(projectId: string, dept: DeptId, v: number) {
  const doc = latestDoc(projectId, dept)
  const src = doc?.versions.find((x) => x.v === v)
  if (!src) return
  const p = findProject(projectId)
  if (!p) return
  // salin juga data terstruktur (naskah/storyboard) agar versi pulihan tetap utuh
  const { v: _old, note: _n, createdAt: _c, model: _m, source: _s, ...rest } = src
  const { next, count } = await addVersion(projectId, dept, doc, { ...rest, source: 'manual', createdAt: Date.now(), note: `Dipulihkan dari v${v}` }, task(p, dept).approvedV)
  await mutate(
    projectId,
    (x) => {
      const t = task(x, dept)
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'restored', dept, text: `${deptById(dept).name}: v${next} dipulihkan dari v${v}` },
  )
  notify(`v${next} dipulihkan dari v${v}`)
}

// ---------------------------------------------------------------- STEP 8 · Departemen Riset
export interface ResearchInput {
  topic: string
  category: ResearchCategory
  questions: string
  notes: string
  projectId: string | null
}

export function openResearch(view: PMState['researchView']) {
  pm.set({ open: true, view: 'dashboard', tab: 'research', researchView: view })
  connectPM()
}

export async function createResearch(i: ResearchInput): Promise<string> {
  const topic = i.topic.trim()
  if (!topic) throw new Error('Topik riset wajib diisi.')
  if (topic.length > 200) throw new Error('Topik maksimal 200 karakter.')
  const now = Date.now()
  const r: ResearchRequest = {
    schema: 1,
    id: newId('r'),
    topic,
    category: i.category,
    questions: i.questions.split('\n').map((q) => q.trim()).filter(Boolean).slice(0, 12),
    notes: i.notes.trim().slice(0, 2000),
    projectId: i.projectId,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
    forwardedTo: [],
    result: null,
  }
  pm.set({ research: [r, ...state.research], researchView: { mode: 'detail', id: r.id } })
  await write((repo) => repo.saveResearch(r))
  if (r.projectId && findProject(r.projectId))
    await mutate(r.projectId, () => {}, { type: 'research', dept: 'riset', text: `Permintaan riset web dibuat: "${topic}" – menunggu Claude` }).catch(() => {})
  notify('Permintaan riset dibuat – minta Claude menjalankannya')
  return r.id
}

const findResearch = (id: string) => state.research.find((r) => r.id === id) ?? null

async function saveResearchPatch(id: string, patch: Partial<ResearchRequest>) {
  const cur = findResearch(id)
  if (!cur) throw new Error('Riset tidak ditemukan.')
  const r = { ...cur, ...patch, updatedAt: Date.now() }
  pm.set({ research: state.research.map((x) => (x.id === id ? r : x)) })
  await write((repo) => repo.saveResearch(r))
}

/** minta riset ulang dengan catatan (hasil lama tetap tampil sampai diganti) */
export async function requeueResearch(id: string, note: string) {
  await saveResearchPatch(id, { status: 'queued', revisionNote: note.trim() || null, error: null, startedAt: null, worker: null })
  notify('Riset ulang diminta – minta Claude menjalankannya')
}

export async function deleteResearch(id: string) {
  pm.set({ research: state.research.filter((r) => r.id !== id), researchView: { mode: 'list' } })
  await write((repo) => repo.deleteResearch(id))
  notify('Riset dihapus')
}

/** baca hasil departemen sebuah proyek sekali (untuk proyek yang tidak sedang dibuka) */
function loadResultsOnce(projectId: string): Promise<Partial<Record<DeptId, ResultDoc>>> {
  if (state.resultsFor === projectId && state.resultsLoaded) return Promise.resolve(state.results)
  return new Promise((resolve, reject) => {
    if (!repo) return reject(new Error('Backend belum terhubung.'))
    let done = false
    let unsub: (() => void) | null = null
    const t = window.setTimeout(() => !done && (done = true, unsub?.(), reject(new Error('Database belum merespons.'))), 10_000)
    unsub = repo.subscribeResults(projectId, (docs) => {
      if (done) return
      done = true
      window.clearTimeout(t)
      queueMicrotask(() => unsub?.())
      const map: Partial<Record<DeptId, ResultDoc>> = {}
      for (const d of docs) if (d?.dept) map[d.dept] = d
      resolve(map)
    }, (msg) => !done && (done = true, window.clearTimeout(t), reject(new Error(msg))))
  })
}

/** teruskan hasil riset ke tugas "Riset & Strategi" sebuah proyek → versi baru (Review) → diteruskan ke Naskah setelah disetujui */
export async function forwardResearch(researchId: string, projectId: string) {
  const r = findResearch(researchId)
  const p = findProject(projectId)
  if (!r || !p) throw new Error('Riset atau proyek tidak ditemukan.')
  const res = normalizeResult(r.result, r.category)
  if (r.status !== 'done' || !res) throw new Error('Riset belum selesai.')
  if (!p.tasks.some((t) => t.dept === 'riset'))
    await mutate(projectId, (x) => {
      x.tasks = [newTask('riset', Date.now()), ...x.tasks]
    })
  const results = await loadResultsOnce(projectId)
  const approvedV = findProject(projectId)!.tasks.find((t) => t.dept === 'riset')!.approvedV
  const { next, count } = await addVersion(projectId, 'riset', results.riset, {
    text: researchToText(r, res),
    source: 'research',
    createdAt: Date.now(),
    model: 'Claude · riset web',
    note: `Dari riset web: ${r.topic}`,
    researchId: r.id,
  }, approvedV)
  await mutate(
    projectId,
    (x) => {
      const t = task(x, 'riset')
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'research', dept: 'riset', text: `Hasil riset web "${r.topic}" diteruskan sebagai v${next} (${res.sources.length} sumber) – review lalu setujui agar diteruskan ke Naskah` },
  )
  await saveResearchPatch(researchId, { forwardedTo: [...new Set([...(r.forwardedTo ?? []), projectId])] })
  notify(`Riset diteruskan ke "${p.name}" (v${next})`)
}

// ---------------------------------------------------------------- STEP 11 · Produksi Audio & Video
export function openProduction(id?: string) {
  pm.set({ open: true, view: 'dashboard', tab: 'production', prodView: id ? { id } : {} })
  connectPM()
}

export async function setAudioSettings(projectId: string, a: AudioSettings) {
  const p = findProject(projectId)
  if (!p || JSON.stringify(p.audioSettings) === JSON.stringify(a)) return
  await mutate(projectId, (x) => (x.audioSettings = a))
}

/** simpan rencana edit video (urutan, durasi, transisi, subtitle, media, musik, format) */
export async function saveVideoPlan(projectId: string, plan: VideoPlan, entry?: string) {
  const p = findProject(projectId)
  if (!p) return
  const clean: VideoPlan = { ...plan, settings: sanitizeSettings(plan.settings), updatedAt: Date.now() }
  if (JSON.stringify({ ...p.videoPlan, updatedAt: 0 }) === JSON.stringify({ ...clean, updatedAt: 0 })) return
  await mutate(projectId, (x) => (x.videoPlan = clean), entry ? { type: 'edited', dept: 'editing', text: entry } : undefined)
}

const findJob = (id: string) => state.production.find((j) => j.id === id) ?? null

/** kirim pekerjaan produksi ke antrean (dirender Claude di container cloud) */
export async function createProduction(
  kind: 'audio' | 'video',
  projectId: string,
  data: { title: string; audio: AudioSettings; segments?: VoSegment[]; plan?: VideoPlan; scriptV?: number | null },
): Promise<string> {
  const p = findProject(projectId)
  if (!p) throw new Error('Proyek tidak ditemukan.')
  if (kind === 'audio' && !data.segments?.some((s) => s.text.trim())) throw new Error('Tidak ada teks voice over.')
  if (kind === 'video' && !data.plan?.scenes.some((s) => s.include)) throw new Error('Tidak ada adegan untuk dirender.')
  const now = Date.now()
  const j: ProductionJob = {
    schema: 1,
    id: newId('pr'),
    kind,
    projectId,
    projectName: p.name,
    title: data.title.trim().slice(0, 120) || p.name,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
    audio: data.audio,
    ...(kind === 'audio' ? { segments: data.segments!.map((s) => ({ ...s, text: s.text.slice(0, 4000) })) } : {}),
    ...(kind === 'video' ? { video: { settings: sanitizeSettings(data.plan!.settings), scenes: data.plan!.scenes } } : {}),
    scriptV: data.scriptV ?? null,
    result: null,
    linkedV: null,
  }
  pm.set({ production: [j, ...state.production] })
  await write((r) => r.saveProduction(j))
  const dept: DeptId = kind === 'audio' ? 'audio' : 'editing'
  await mutate(projectId, () => {}, { type: 'production', dept, text: `${kind === 'audio' ? 'Render voice over' : 'Render video'} dikirim ke antrean – menunggu Claude` }).catch(() => {})
  notify('Pekerjaan produksi dibuat – minta Claude merendernya')
  return j.id
}

async function saveJobPatch(id: string, patch: Partial<ProductionJob>) {
  const cur = findJob(id)
  if (!cur) throw new Error('Pekerjaan produksi tidak ditemukan.')
  const j = { ...cur, ...patch, updatedAt: Date.now() }
  pm.set({ production: state.production.map((x) => (x.id === id ? j : x)) })
  await write((r) => r.saveProduction(j))
}

export async function requeueProduction(id: string, note: string) {
  await saveJobPatch(id, { status: 'queued', note: note.trim() || null, error: null, startedAt: null, worker: null })
  notify('Render ulang diminta – minta Claude menjalankannya')
}

/** hapus pekerjaan; `withFiles` = hapus juga file hasil dari penyimpanan (tidak bisa dibatalkan) */
export async function deleteProduction(id: string, withFiles: boolean) {
  const j = findJob(id)
  if (!j) return
  if (withFiles) {
    const res = normalizeProdResult(j.result)
    for (const f of res?.files ?? []) {
      await deleteAsset(f.assetId)
      if (f.posterId) await deleteAsset(f.posterId)
    }
  }
  pm.set({ production: state.production.filter((x) => x.id !== id), prodView: {} })
  await write((r) => r.deleteProduction(id))
  notify(withFiles ? 'Pekerjaan & file hasil dihapus' : 'Pekerjaan dihapus dari daftar')
}

/** masukkan hasil render ke tugas proyek (Audio / Editing) sebagai versi baru → Review */
export async function linkProduction(jobId: string) {
  const j = findJob(jobId)
  if (!j?.projectId) throw new Error('Pekerjaan tidak terhubung ke proyek.')
  const p = findProject(j.projectId)
  if (!p) throw new Error('Proyek tidak ditemukan.')
  const res = normalizeProdResult(j.result)
  if (j.status !== 'done' || !res) throw new Error('Render belum selesai.')
  const dept: DeptId = j.kind === 'audio' ? 'audio' : 'editing'
  if (!p.tasks.some((t) => t.dept === dept))
    await mutate(p.id, (x) => {
      x.tasks = DEPT_ORDER.filter((d) => d === dept || x.tasks.some((t) => t.dept === d)).map((d) => x.tasks.find((t) => t.dept === d) ?? newTask(d, Date.now()))
    })
  const results = await loadResultsOnce(p.id)
  const approvedV = findProject(p.id)!.tasks.find((t) => t.dept === dept)!.approvedV
  const { next, count } = await addVersion(p.id, dept, results[dept], {
    text: resultSummary(j.kind, j.title, res, j.audio),
    source: 'production',
    createdAt: Date.now(),
    model: 'Claude · render cloud',
    note: `Hasil render: ${j.title}`,
    productionId: j.id,
  }, approvedV)
  await mutate(
    p.id,
    (x) => {
      const t = task(x, dept)
      t.status = 'review'
      t.versions = count
      t.lastError = null
      t.updatedAt = Date.now()
    },
    { type: 'production', dept, text: `${j.kind === 'audio' ? 'Voice over' : 'Video'} hasil render dimasukkan sebagai v${next} (${res.files.length} file, ${res.durationSec.toFixed(1)} dtk) – review lalu setujui` },
  )
  await saveJobPatch(jobId, { linkedV: next })
  notify(`Hasil render masuk ke tugas sebagai v${next}`)
}

/** peringatan saat menutup halaman ketika AI masih bekerja */
window.addEventListener('beforeunload', (e) => {
  if (Object.keys(state.running).length) {
    e.preventDefault()
    e.returnValue = ''
  }
})

// hanya mode pengembangan: akses untuk pengujian otomatis (tidak ada di build produksi)
if (import.meta.env.DEV) {
  import('./ai/registry').then(({ registerTextProvider }) => {
    ;(window as unknown as Record<string, unknown>).__pm = { store: pm, registerTextProvider }
  })
}
