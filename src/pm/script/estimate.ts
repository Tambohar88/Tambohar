import { pace, targetRange } from './catalog'
import type { ScriptDoc, ScriptSettings, TimedSegment, VoEstimate } from './types'

/** hitung kata yang diucapkan (angka dihitung sebagai kata; tanda baca diabaikan) */
export function countWords(s: string | undefined) {
  if (!s) return 0
  return s
    .replace(/\[[^\]]*\]/g, ' ') // [jeda] dsb tidak diucapkan
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

/** jeda alami antarbagian (detik) */
const GAP = 0.4

/** daftar bagian yang diucapkan, berurutan */
export function spokenParts(d: ScriptDoc): { key: string; label: string; text: string }[] {
  const out = [{ key: 'hook', label: 'Hook', text: d.hook.narration }]
  d.scenes.forEach((s, i) => {
    out.push({ key: 'scene' + i, label: `Adegan ${i + 1}: ${s.title}`, text: s.narration })
    if (s.transition) out.push({ key: 'trans' + i, label: `Transisi ${i + 1}`, text: s.transition })
  })
  out.push({ key: 'climax', label: 'Klimaks', text: d.climax.narration })
  out.push({ key: 'closing', label: 'Penutup', text: d.closing.narration })
  out.push({ key: 'cta', label: 'Call to action', text: d.cta.narration })
  return out.filter((p) => p.text?.trim())
}

/** estimasi durasi voice-over per bagian & total, dibandingkan dengan target */
export function estimateVO(d: ScriptDoc, s: ScriptSettings): VoEstimate {
  const wps = pace(s.pace).wps
  let t = 0
  let words = 0
  const segments: TimedSegment[] = spokenParts(d).map((p, i) => {
    const w = countWords(p.text)
    const start = t + (i ? GAP : 0)
    const end = start + w / wps
    t = end
    words += w
    return { key: p.key, label: p.label, start, end, words: w }
  })
  const seconds = Math.round(t)
  const target = targetRange(s)
  const fit = seconds < target.min ? 'kurang' : seconds > target.max ? 'lebih' : 'pas'
  return { words, seconds, wps, segments, target, fit }
}

export const mmss = (sec: number) => {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
