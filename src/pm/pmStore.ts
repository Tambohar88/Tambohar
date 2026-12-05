import { useSyncExternalStore } from 'react'
import { contentType, deriveStatus } from './catalog'
import { DEPT_ORDER, deptById } from './departments'
import { buildPrompt } from './ai/prompt'
import { textProvider } from './ai/registry'
import { AIError } from './ai/types'
import { connectRepository } from './storage'
import { fitResultDoc, newId, type ProjectRepository, type RepoInfo } from './storage/types'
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
  tab: 'projects' | 'integrations'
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
export async function runDept(projectId: string, dept: DeptId, note?: string) {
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
  const prompt = buildPrompt(p, dept, captured, revision)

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
      revision ? { type: 'revision', dept, text: `Revisi diminta ke AI: "${note!.slice(0, 140)}"` } : { type: 'run', dept, text: `${name} mulai dikerjakan oleh ${provider.name}` },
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
    const { next, count } = await addVersion(projectId, dept, latestDoc(projectId, dept, doc), {
      text: res.text,
      source: 'claude',
      createdAt: Date.now(),
      model: res.model,
      truncated: res.truncated || undefined,
      note: revision ? note : undefined,
    }, approvedV)
    await mutate(
      projectId,
      (x) => {
        const t = task(x, dept)
        t.status = 'review'
        t.versions = count
        t.updatedAt = Date.now()
      },
      { type: 'result', dept, text: `Hasil v${next} tersimpan (${res.model})${res.truncated ? ' · terpotong batas panjang' : ''} – menunggu review` },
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
  await saveManual(projectId, dept, src.text, `Dipulihkan dari v${v}`)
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
