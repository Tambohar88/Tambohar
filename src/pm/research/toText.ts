import { CLAIM_META, category, RELIABILITY, SOURCE_TYPE } from './catalog'
import type { NormalizedResult } from './validate'
import type { ResearchRequest } from './types'

const refs = (s: string[]) => (s.length ? ' (' + s.join(', ') + ')' : ' (tanpa sumber)')

/**
 * Hasil riset → teks terstruktur untuk tugas "Riset & Strategi" di AI Project Manager.
 * Label fakta/dugaan/legenda/opini & status verifikasi ikut terbawa agar departemen Naskah
 * tidak menyajikan legenda atau dugaan sebagai fakta.
 */
export function researchToText(req: ResearchRequest, r: NormalizedResult): string {
  const L: string[] = []
  const date = r.method.searchedAt ? new Date(r.method.searchedAt).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'
  L.push(`RISET WEB – ${req.topic}`)
  L.push(`Kategori: ${category(req.category).label} · Diriset: ${date} · Mesin: ${r.method.engine} · ${r.sources.length} sumber`)
  L.push('')
  L.push('RINGKASAN PENELITIAN')
  L.push(r.summary || '-')
  L.push('')
  L.push('FAKTA UTAMA (label: Fakta / Dugaan / Legenda / Opini; ✓ = terverifikasi, ⚠ = belum)')
  r.keyFacts.forEach((f, i) => L.push(`${i + 1}. [${CLAIM_META[f.kind].label.toUpperCase()} ${f.verified ? '✓' : '⚠'}] ${f.text}${refs(f.sources)}${f.note ? ' – ' + f.note : ''}`))
  if (r.timeline.length) {
    L.push('')
    L.push('KRONOLOGI')
    r.timeline.forEach((t) => L.push(`- ${t.when}: ${t.event}${t.kind && t.kind !== 'fakta' ? ` [${CLAIM_META[t.kind].label}]` : ''}${refs(t.sources)}`))
  }
  if (r.comparison.length) {
    L.push('')
    L.push('PERBANDINGAN SUMBER')
    r.comparison.forEach((c) => L.push(`- ${c.topic}: sepakat – ${c.agree || '-'}; berbeda – ${c.differ || '-'}${refs(c.sources)}`))
  }
  if (r.disputed.length) {
    L.push('')
    L.push('INFORMASI YANG MASIH DIPERDEBATKAN')
    r.disputed.forEach((d) => {
      L.push(`- ${d.claim}`)
      d.views.forEach((v) => L.push(`  • ${v.view}${refs(v.sources)}`))
    })
  }
  const warns = [...r.autoWarnings, ...r.warnings]
  if (warns.length) {
    L.push('')
    L.push('PERINGATAN VERIFIKASI')
    warns.forEach((w) => L.push('⚠ ' + w))
  }
  if (r.angles.length) {
    L.push('')
    L.push('REKOMENDASI SUDUT STORYTELLING')
    r.angles.forEach((a, i) => L.push(`${i + 1}. ${a.title} – Hook: ${a.hook}. Alasan: ${a.why}${a.caution ? ` (Hati-hati: ${a.caution})` : ''}`))
  }
  L.push('')
  L.push('SUMBER REFERENSI')
  r.sources.forEach((s) => L.push(`${s.id}. ${s.title} – ${s.publisher}${s.published ? ' (' + s.published + ')' : ''} · ${SOURCE_TYPE[s.type]} · keandalan ${RELIABILITY[s.reliability].label} – ${s.url}`))
  return L.join('\n')
}
