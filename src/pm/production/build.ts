import { referenceVersion } from '../ai/prompt'
import { countWords, spokenParts } from '../script/estimate'
import { settingsOf } from '../script/catalog'
import { sceneSlots } from '../visual/scenes'
import type { DeptId, Project, ResultDoc } from '../types'
import { audioSettingsOf, defaultVideoSettings, MUSIC, RESOLUTIONS, FORMATS, transition, transitionFromText, TRANSITIONS, TTS_WPS, VOICES, PITCHES, INTONATIONS } from './catalog'
import { sanitizeKartun } from './kartun'
import type { OwnVoice, AudioSettings, ProdFile, ProdResult, VideoPlan, VideoScene, VideoSettings, VoSegment } from './types'

const r1 = (x: number) => Math.round(x * 10) / 10
const half = (x: number) => Math.max(1.5, Math.round(x * 2) / 2)

/** perkiraan lama ucapan mesin TTS (detik) – angka pastinya muncul setelah dirender */
export const voSeconds = (text: string, rate: number) => {
  const w = countWords(text)
  return w ? w / (TTS_WPS * rate) : 0
}

type Results = Partial<Record<DeptId, ResultDoc>>

/** naskah referensi (disetujui, atau versi terbaru) */
export function scriptRef(p: Project, results: Results) {
  const v = referenceVersion(p, results.naskah)
  return v?.script ? v : null
}

/** bagian voice over dari naskah – kata-kata narasi TIDAK diubah */
export function voSegmentsOf(p: Project, results: Results): VoSegment[] {
  const v = scriptRef(p, results)
  return v?.script ? spokenParts(v.script).map((s) => ({ key: s.key, label: s.label, text: s.text })) : []
}

/**
 * Adegan video dari storyboard (Produksi Visual) bila ada, jika tidak dari naskah.
 * Narasi & urutan berasal dari naskah; transisi dari storyboard.
 */
export function scenesFromSources(p: Project, results: Results): { scenes: VideoScene[]; scriptV?: number; storyboardV?: number } {
  const sv = referenceVersion(p, results.visual)
  if (sv?.slots?.length) {
    const sb = sv.storyboard
    return {
      scenes: sv.slots.map((s, i) => ({
        key: s.key,
        label: s.label,
        narration: s.narration,
        subtitle: '',
        onScreen: s.onScreen,
        duration: half(s.duration),
        transition: i ? transitionFromText(sb?.scenes[i - 1]?.transition) : 'potong',
        include: true,
        media: null,
      })),
      scriptV: sv.scriptV,
      storyboardV: sv.v,
    }
  }
  const nv = scriptRef(p, results)
  if (!nv?.script) return { scenes: [] }
  const ss = nv.scriptSettings ?? settingsOf(p)
  return {
    scenes: sceneSlots(nv.script, ss, 8).map((s, i) => ({
      key: s.key,
      label: s.label,
      narration: s.narration,
      subtitle: '',
      onScreen: s.onScreen,
      duration: half(s.duration),
      transition: i ? 'fade' : 'potong',
      include: true,
      media: null,
    })),
    scriptV: nv.v,
  }
}

/** rencana edit: tersimpan di proyek, atau dibuat dari naskah/storyboard */
export function planOf(p: Project, results: Results): VideoPlan | null {
  if (p.videoPlan?.scenes?.length) return p.videoPlan
  const src = scenesFromSources(p, results)
  if (!src.scenes.length) return null
  return { scenes: src.scenes, settings: defaultVideoSettings(p.platforms), scriptV: src.scriptV, storyboardV: src.storyboardV, updatedAt: 0 }
}

/** susun ulang dari sumber, mempertahankan media/subtitle/durasi milik adegan dengan kunci yang sama */
export function rebuildPlan(p: Project, results: Results, old: VideoPlan | null): VideoPlan | null {
  const src = scenesFromSources(p, results)
  if (!src.scenes.length) return null
  const byKey = new Map((old?.scenes ?? []).map((s) => [s.key, s]))
  return {
    scenes: src.scenes.map((s) => {
      const o = byKey.get(s.key)
      return o ? { ...s, media: o.media, subtitle: o.subtitle, include: o.include, transition: o.transition, duration: o.duration } : s
    }),
    settings: old?.settings ?? defaultVideoSettings(p.platforms),
    scriptV: src.scriptV,
    storyboardV: src.storyboardV,
    updatedAt: Date.now(),
  }
}

export interface TimedScene {
  scene: VideoScene
  n: number
  start: number
  dur: number
  vo: number
  extended: boolean
  tin: number
}

/** linimasa perkiraan (sama dengan aturan worker): adegan diperpanjang bila VO lebih panjang */
export function timeline(plan: VideoPlan, a: AudioSettings): { items: TimedScene[]; total: number } {
  const sc = plan.scenes.filter((s) => s.include)
  const items: TimedScene[] = []
  let t = 0
  sc.forEach((s, i) => {
    const next = sc[i + 1]
    const trNext = next ? transition(next.transition).sec : 0
    const vo = plan.settings.voice && s.narration.trim() ? voSeconds(s.narration, a.rate) : 0
    const want = Math.max(1, s.duration)
    const need = vo ? vo + 0.3 + trNext : 0
    const dur = Math.max(want, need)
    const prev = items[i - 1]
    const tin = i ? Math.min(transition(s.transition).sec, dur * 0.4, prev.dur * 0.4) : 0
    const start = i ? t - tin : 0
    items.push({ scene: s, n: i + 1, start: r1(start), dur: r1(dur), vo: r1(vo), extended: dur > want + 0.05, tin })
    t = start + dur
  })
  return { items, total: r1(t) }
}

/** periksa rencana sebelum dikirim ke render */
export function checkPlan(plan: VideoPlan): string | null {
  const inc = plan.scenes.filter((s) => s.include)
  if (!inc.length) return 'Sertakan minimal satu adegan.'
  if (!plan.settings.formats.length) return 'Pilih minimal satu format (9:16 atau 16:9).'
  if (inc.some((s) => !(s.duration >= 1 && s.duration <= 120))) return 'Durasi tiap adegan harus 1–120 detik.'
  if (plan.settings.voice && plan.settings.voiceSource === 'rekaman' && !plan.settings.ownVoice) return 'Unggah rekaman suara Anda dulu (atau pilih Suara AI).'
  if (!plan.settings.voice && !inc.some((s) => s.media) && !plan.settings.subtitles && plan.settings.music === 'none')
    return 'Video akan kosong: aktifkan voice over, subtitle, musik, atau tambahkan klip.'
  return null
}

export function checkAudio(a: AudioSettings): AudioSettings {
  return {
    voice: VOICES.some((v) => v.id === a.voice) ? a.voice : 'natural-tegas',
    rate: a.rate,
    pitch: PITCHES.some((v) => v.id === a.pitch) ? a.pitch : 'normal',
    intonation: INTONATIONS.some((v) => v.id === a.intonation) ? a.intonation : 'normal',
  }
}

export function sanitizeSettings(s: VideoSettings): VideoSettings {
  return {
    formats: FORMATS.map((f) => f.id).filter((f) => s.formats.includes(f)),
    resolution: RESOLUTIONS.some((r) => r.id === s.resolution) ? s.resolution : '1080p',
    subtitles: !!s.subtitles,
    music: MUSIC.some((m) => m.id === s.music) ? s.music : 'none',
    musicVolume: Math.max(0, Math.min(100, Math.round(s.musicVolume))),
    voice: !!s.voice,
    ...(s.style === 'kartun3d' ? { style: 'kartun3d' as const, kartun: sanitizeKartun(s.kartun) } : {}),
    ...(s.voiceSource === 'rekaman' ? { voiceSource: 'rekaman' as const, ownVoice: cleanOwnVoice(s.ownVoice) } : {}),
  }
}
function cleanOwnVoice(o: unknown): OwnVoice | null {
  const x = (o ?? {}) as Record<string, unknown>
  if (typeof x.assetId !== 'string' || !/^[a-f0-9]{32}$/.test(x.assetId)) return null
  return { assetId: x.assetId, name: String(x.name ?? 'rekaman').slice(0, 80), sizeBytes: Number(x.sizeBytes) || 0, contentType: String(x.contentType ?? '').slice(0, 60), durationSec: Math.max(0, Number(x.durationSec) || 0) }
}

export const validTransition = (t: string) => TRANSITIONS.some((x) => x.id === t)

// ------------------------------------------------------------ pengaman hasil worker
const ASSET = /^[a-f0-9]{32}$/
const ROLES = new Set(['audio-preview', 'audio-pack', 'video', 'video-pack'])
const FMT = new Set(['m4a', 'zip', 'mp4'])
const num = (x: unknown) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : undefined)
const str = (x: unknown, n = 300) => (typeof x === 'string' ? x.slice(0, n) : '')

/**
 * Hanya file yang menunjuk aset nyata (id 32 heks) dengan peran & format dikenal yang ditampilkan.
 * Teks apa pun dari dokumen ditampilkan sebagai teks biasa.
 */
export function normalizeProdResult(raw: unknown): ProdResult | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const files: ProdFile[] = []
  for (const f of Array.isArray(r.files) ? r.files : []) {
    if (!f || typeof f !== 'object') continue
    const x = f as Record<string, unknown>
    if (typeof x.assetId !== 'string' || !ASSET.test(x.assetId) || !ROLES.has(x.role as string) || !FMT.has(x.format as string)) continue
    files.push({
      assetId: x.assetId,
      role: x.role as ProdFile['role'],
      format: x.format as ProdFile['format'],
      label: str(x.label, 120) || 'File',
      name: str(x.name, 120).replace(/[^\w.\-]/g, '_') || 'neo-file',
      sizeBytes: num(x.sizeBytes) ?? 0,
      durationSec: num(x.durationSec),
      aspect: x.aspect === '9:16' || x.aspect === '16:9' ? x.aspect : undefined,
      width: num(x.width),
      height: num(x.height),
      posterId: typeof x.posterId === 'string' && ASSET.test(x.posterId) ? x.posterId : undefined,
      contains: Array.isArray(x.contains) ? x.contains.filter((c): c is string => typeof c === 'string').slice(0, 20).map((c) => c.slice(0, 80)) : undefined,
      mp3Entry: typeof x.mp3Entry === 'string' ? x.mp3Entry.slice(0, 80) : undefined,
    })
  }
  if (!files.length) return null
  const arr = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 400)).slice(0, 60) : [])
  return {
    files,
    durationSec: num(r.durationSec) ?? 0,
    timeline: (Array.isArray(r.timeline) ? r.timeline : [])
      .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
      .map((t) => ({ key: str(t.key, 40), label: str(t.label, 120), start: num(t.start) ?? 0, end: num(t.end) ?? 0 }))
      .slice(0, 200),
    engine: str(r.engine, 400),
    warnings: arr(r.warnings),
    log: arr(r.log),
    renderSec: num(r.renderSec),
    renderedAt: num(r.renderedAt) ?? 0,
  }
}

/** ringkasan teks untuk versi hasil tugas proyek */
export function resultSummary(kind: 'audio' | 'video', title: string, res: ProdResult, a: AudioSettings): string {
  const lines = [
    `${kind === 'audio' ? 'VOICE OVER' : 'VIDEO'} – ${title}`,
    `Durasi: ${res.durationSec.toFixed(1).replace('.', ',')} detik`,
    `Suara: ${a.voice} · kecepatan ×${a.rate} · nada ${a.pitch} · intonasi ${a.intonation}`,
    `Mesin: ${res.engine}`,
    '',
    'FILE (tersimpan di penyimpanan artifact, bisa dibuka dari iPhone):',
    ...res.files.map((f) => `• ${f.label} – ${f.name}${f.aspect ? ` (${f.width}×${f.height})` : ''}`),
  ]
  if (res.timeline.length) {
    lines.push('', 'LINIMASA:')
    for (const t of res.timeline) lines.push(`[${t.start.toFixed(1)}–${t.end.toFixed(1)} dtk] ${t.label}`)
  }
  if (res.warnings.length) lines.push('', 'CATATAN:', ...res.warnings.map((w) => '• ' + w))
  return lines.join('\n')
}

export { audioSettingsOf }

/** potong narasi menjadi potongan subtitle (aturan sama dengan worker) */
export function chunkWords(text: string, max: number): string[] {
  const words = text.replace(/\[[^\]]*\]/g, ' ').replace(/[*_"“”]/g, '').split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur: string[] = []
  for (const w of words) {
    cur.push(w)
    if (cur.length >= max || (cur.length >= Math.max(3, max - 3) && /[.,!?;:]$/.test(w))) {
      out.push(cur.join(' '))
      cur = []
    }
  }
  if (cur.length) {
    if (out.length && cur.length <= 2) out[out.length - 1] += ' ' + cur.join(' ')
    else out.push(cur.join(' '))
  }
  return out
}

/** potongan subtitle yang tampil pada detik ke-`t` dalam adegan (VO mulai 0,15 dtk) */
export function cueAt(text: string, voDur: number, t: number, max = 6): string {
  const ch = chunkWords(text, max)
  if (!ch.length) return ''
  const total = ch.reduce((n, c) => n + c.split(' ').length, 0)
  let at = 0.15
  for (const c of ch) {
    const d = (voDur * c.split(' ').length) / total
    if (t < at + d) return t >= at - 0.05 ? c : ''
    at += d
  }
  return ''
}
