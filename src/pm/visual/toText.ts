import { mmss } from '../script/estimate'
import { vstyle } from './catalog'
import { secs } from './scenes'
import type { SceneSlot, Storyboard, VisualSettings } from './types'

/** storyboard → teks ringkas (disimpan sebagai teks versi & diteruskan ke Editing/Publikasi) */
export function storyboardToText(sb: Storyboard, slots: SceneSlot[], vs: VisualSettings): string {
  const L: string[] = []
  const total = slots.length ? slots[slots.length - 1].end : 0
  L.push(`STORYBOARD – ${sb.title}`)
  L.push(`Gaya: ${vstyle(vs.style).label} · Rasio ${vs.aspect} · ${slots.length} adegan · ${mmss(total)} · ${slots.reduce((a, s) => a + s.clips, 0)} klip (maks ${vs.clipSec} dtk)`)
  if (sb.styleGuide.look || sb.styleGuide.palette) L.push(`Panduan visual: ${[sb.styleGuide.look, sb.styleGuide.palette && 'palet ' + sb.styleGuide.palette, sb.styleGuide.lighting, sb.styleGuide.lens].filter(Boolean).join(' · ')}`)
  if (sb.characters.length) {
    L.push('')
    L.push('KARAKTER (dikunci untuk konsistensi)')
    sb.characters.forEach((c) => L.push(`- ${c.id} ${c.name} (${c.role}): ${c.appearance}`))
  }
  if (sb.locations.length) {
    L.push('')
    L.push('LATAR')
    sb.locations.forEach((l) => L.push(`- ${l.id} ${l.name}: ${l.description}`))
  }
  sb.scenes.forEach((sc, i) => {
    const s = slots[i]
    L.push('')
    L.push(`ADEGAN ${s.n} · ${mmss(s.start)}–${mmss(s.end)} · ${secs(s.duration)}${s.clips > 1 ? ` · ${s.clips} klip` : ''}`)
    L.push(`Narasi: ${s.narration}`)
    L.push(`Visual: ${sc.visual}`)
    if (sc.characters.length || sc.location) L.push(`Karakter/latar: ${[...sc.characters, sc.location].filter(Boolean).join(', ')}`)
    L.push(`Prompt gambar: ${sc.imagePrompt}`)
    sc.clips.forEach((c, k) => L.push(`Prompt animasi${sc.clips.length > 1 ? ` klip ${k + 1}` : ''}: ${c || sc.animationPrompt}`))
    L.push(`Kamera: ${sc.camera} · Cahaya: ${sc.lighting} · Transisi: ${sc.transition}`)
  })
  return L.join('\n')
}
