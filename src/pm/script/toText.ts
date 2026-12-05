import { durationLabel, pace, style } from './catalog'
import { mmss } from './estimate'
import type { ScriptDoc, ScriptSettings, VoEstimate } from './types'

/** naskah terstruktur → teks siap pakai (disimpan sebagai teks versi & diteruskan ke Visual/Audio/Editing) */
export function scriptToText(d: ScriptDoc, s: ScriptSettings, e: VoEstimate): string {
  const seg = (k: string) => e.segments.find((x) => x.key === k)
  const ts = (k: string) => {
    const x = seg(k)
    return x ? `[${mmss(x.start)}–${mmss(x.end)}] ` : ''
  }
  const L: string[] = []
  const extra = (p: { onScreen?: string; visual?: string }) => {
    if (p.onScreen) L.push(`Teks layar: ${p.onScreen}`)
    if (p.visual) L.push(`Visual: ${p.visual}`)
  }
  L.push(`NASKAH – ${d.title}`)
  L.push(`Gaya: ${style(s.style).label} · Durasi target: ${durationLabel(s)} · Estimasi VO: ${mmss(e.seconds)} (${e.words} kata, tempo ${pace(s.pace).label.toLowerCase()})`)
  L.push('')
  L.push(`1. ${ts('hook')}HOOK PEMBUKA`)
  L.push(`Narasi: ${d.hook.narration}`)
  extra(d.hook)
  L.push('')
  L.push('2. NARASI UTAMA')
  d.scenes.forEach((sc, i) => {
    L.push(`${ts('scene' + i)}ADEGAN ${i + 1} – ${sc.title}`)
    L.push(`Narasi: ${sc.narration}`)
    extra(sc)
    if (sc.transition) L.push(`   ↳ ${ts('trans' + i)}TRANSISI → ${sc.transition}`)
    L.push('')
  })
  L.push(`4. ${ts('climax')}KLIMAKS`)
  L.push(`Narasi: ${d.climax.narration}`)
  extra(d.climax)
  L.push('')
  L.push(`5. ${ts('closing')}PENUTUP`)
  L.push(`Narasi: ${d.closing.narration}`)
  extra(d.closing)
  L.push('')
  L.push(`6. ${ts('cta')}CALL TO ACTION`)
  L.push(`Narasi: ${d.cta.narration}`)
  extra(d.cta)
  L.push('')
  L.push('7. ESTIMASI DURASI VOICE-OVER')
  L.push(`Total ± ${mmss(e.seconds)} (${e.seconds} detik) · ${e.words} kata · ${e.wps} kata/detik` + (e.target ? ` · target ${e.target.min}–${e.target.max} detik → ${e.fit === 'pas' ? 'PAS' : e.fit === 'kurang' ? 'TERLALU PENDEK' : 'TERLALU PANJANG'}` : ''))
  if (d.factsUsed.length) {
    L.push('')
    L.push('FAKTA DARI RISET YANG DIPAKAI')
    d.factsUsed.forEach((f) => L.push('- ' + f))
  }
  return L.join('\n')
}
