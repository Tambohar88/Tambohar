import { spokenParts } from './estimate'
import type { FactIssue, ScriptDoc } from './types'

/**
 * Pemeriksa fakta otomatis (heuristik, tanpa AI):
 * 1. setiap angka/tahun di naskah harus ada di hasil Riset;
 * 2. kalimat yang membahas poin LEGENDA/DUGAAN/OPINI riset harus memakai penanda (konon, diduga, menurut…).
 * Tidak menggantikan review manusia – hanya menandai hal yang perlu dicek.
 */
const normNum = (s: string) => s.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.').replace(/[.,]$/, '')
const numbersIn = (s: string) => new Set((s.match(/\d[\d.,]*/g) ?? []).map(normNum).filter((n) => Number(n) >= 10))
const HEDGE = /(konon|legenda|cerita rakyat|mitos|dipercaya|diyakini|diduga|dugaan|menurut|katanya|disebut|kabarnya|teori|hipotesis|mungkin|perkiraan|diperkirakan|klaim|pendapat|percaya|kisah|dikisahkan|versi)/i
const STOP = new Set('dalam dengan untuk adalah karena tetapi bahwa sebagai sudah tidak belum yang dari pada oleh akan atau juga lebih sangat setelah sebelum situs tahun menjadi mereka orang sekitar tersebut sumber'.split(' '))
const keywords = (s: string) => new Set((s.toLowerCase().match(/[\p{L}]{5,}/gu) ?? []).filter((w) => !STOP.has(w)))

export function checkFacts(d: ScriptDoc, research: { text: string; approved: boolean } | null): FactIssue[] {
  const out: FactIssue[] = []
  if (!research) {
    out.push({ level: 'warn', text: 'Belum ada hasil Riset – fakta di naskah tidak bisa dicek otomatis. Jalankan/setujui Riset terlebih dahulu.' })
    return out
  }
  if (!research.approved) out.push({ level: 'info', text: 'Hasil Riset masih draf (belum disetujui) – fakta dicek terhadap versi terbaru.' })
  const parts = spokenParts(d)
  const all = [...parts.map((p) => p.text), d.hook.onScreen, d.climax.onScreen, d.cta.onScreen, ...d.scenes.map((s) => s.onScreen)].filter(Boolean).join('\n')
  const known = numbersIn(research.text)
  const unknown = [...numbersIn(all)].filter((n) => !known.has(n))
  for (const n of unknown) out.push({ level: 'warn', text: `Angka "${n}" tidak ditemukan di hasil Riset – pastikan naskah tidak mengubah fakta.` })

  const soft = research.text.split('\n').filter((l) => /\[(LEGENDA|DUGAAN|OPINI)\b/.test(l))
  if (soft.length) {
    const sentences = parts.flatMap((p) => p.text.split(/(?<=[.!?…])\s+/).map((s) => ({ s, label: p.label })))
    const flagged = new Set<string>()
    for (const line of soft) {
      const kind = line.match(/\[(LEGENDA|DUGAAN|OPINI)/)![1].toLowerCase()
      const kw = keywords(line.replace(/\[[^\]]*\]|\(S\d+(, S\d+)*\)|\(tanpa sumber\)/g, ''))
      const need = Math.min(2, kw.size)
      if (!need) continue
      for (const { s, label } of sentences) {
        const hit = [...keywords(s)].filter((w) => kw.has(w)).length
        if (hit >= need && !HEDGE.test(s) && !flagged.has(s)) {
          flagged.add(s)
          out.push({ level: 'warn', text: `${label}: kalimat "${s.slice(0, 120)}" membahas poin berlabel ${kind.toUpperCase()} tanpa penanda (mis. "konon", "diduga", "menurut…").` })
        }
      }
    }
  }
  if (!out.some((x) => x.level === 'warn')) out.push({ level: 'info', text: 'Tidak ditemukan angka baru atau legenda/dugaan tanpa penanda. Tetap baca ulang sebelum menyetujui.' })
  return out
}
