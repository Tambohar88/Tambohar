import { estimateVO } from '../script/estimate'
import type { ScriptDoc, ScriptSettings } from '../script/types'
import type { SceneSlot } from './types'

const r1 = (x: number) => Math.round(x * 10) / 10

/**
 * Membagi naskah menjadi adegan visual (deterministik):
 * Hook · tiap adegan naskah (termasuk kalimat transisinya) · Klimaks · Penutup · CTA.
 * Durasi tiap adegan = durasi voice-over bagiannya (dari estimasi naskah).
 */
export function sceneSlots(sd: ScriptDoc, ss: ScriptSettings, clipSec: number): SceneSlot[] {
  const e = estimateVO(sd, ss)
  const seg = (k: string) => e.segments.find((x) => x.key === k)
  const out: Omit<SceneSlot, 'n' | 'clips' | 'duration'>[] = []
  const push = (key: string, label: string, keys: string[], narration: string, onScreen?: string, scriptVisual?: string) => {
    const segs = keys.map(seg).filter(Boolean) as NonNullable<ReturnType<typeof seg>>[]
    if (!segs.length || !narration.trim()) return
    out.push({ key, label, start: segs[0].start, end: segs[segs.length - 1].end, narration, onScreen, scriptVisual })
  }
  push('hook', 'Hook', ['hook'], sd.hook.narration, sd.hook.onScreen, sd.hook.visual)
  sd.scenes.forEach((s, i) =>
    push('scene' + i, `Adegan naskah ${i + 1}: ${s.title}`, s.transition ? ['scene' + i, 'trans' + i] : ['scene' + i], s.transition ? `${s.narration} ${s.transition}` : s.narration, s.onScreen, s.visual),
  )
  push('climax', 'Klimaks', ['climax'], sd.climax.narration, sd.climax.onScreen, sd.climax.visual)
  push('closing', 'Penutup', ['closing'], sd.closing.narration, sd.closing.onScreen, sd.closing.visual)
  push('cta', 'Call to action', ['cta'], sd.cta.narration, sd.cta.onScreen, sd.cta.visual)
  // celah jeda antarbagian dimasukkan ke adegan sebelumnya agar durasi bersambung tanpa lubang
  return out.map((x, i) => {
    const end = i < out.length - 1 ? out[i + 1].start : x.end
    const duration = r1(end - x.start)
    return { ...x, n: i + 1, start: r1(x.start), end: r1(end), duration, clips: Math.max(1, Math.ceil(duration / clipSec - 0.05)) }
  })
}

export const secs = (x: number) => (Number.isInteger(x) ? x + ' dtk' : x.toFixed(1).replace('.', ',') + ' dtk')
