import { contentType, platformLabel } from '../catalog'
import { referenceVersion } from '../ai/prompt'
import type { Project, ResultDoc, ResultVersion } from '../types'
import { durationLabel, pace, style, targetRange } from './catalog'
import type { ScriptSettings, SectionKey } from './types'

export const SECTION_LABEL: Record<SectionKey | 'all', string> = {
  all: 'Seluruh naskah', hook: 'Hook pembuka', scenes: 'Narasi utama & transisi', climax: 'Klimaks', closing: 'Penutup', cta: 'Call to action',
}

/** hasil Riset acuan (disetujui, atau draf terbaru) untuk naskah & pemeriksa fakta */
export function researchRef(p: Project, riset: ResultDoc | undefined): { text: string; approved: boolean; v: number } | null {
  const ref = referenceVersion(p, riset)
  if (!ref) return null
  const t = p.tasks.find((x) => x.dept === 'riset')
  return { text: ref.text, approved: t?.approvedV === ref.v, v: ref.v }
}

/** anggaran kata ucapan dari durasi & tempo */
export function wordBudget(s: ScriptSettings) {
  const r = targetRange(s)
  const wps = pace(s.pace).wps
  return { min: Math.round(r.min * wps * 0.95), max: Math.round(r.max * wps * 0.95), range: r }
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '\n[…dipotong]' : s)

export function buildScriptPrompt(
  p: Project,
  s: ScriptSettings,
  riset: ResultDoc | undefined,
  revision?: { prev: ResultVersion; note: string; section: SectionKey | 'all' },
): string {
  const ct = contentType(p.contentType)
  const st = style(s.style)
  const b = wordBudget(s)
  const res = researchRef(p, riset)
  const long = b.range.target > 120
  const scenes = long ? `${Math.max(4, Math.round(b.range.target / 40))}–${Math.max(5, Math.round(b.range.target / 30))}` : b.range.target <= 45 ? '2–3' : '3–4'
  const L: string[] = []
  L.push('Kamu adalah penulis naskah profesional di Departemen Naskah (Scriptwriting) studio konten "NEO AI STUDIO".')
  L.push(`Tulis naskah ${ct.media === 'audio' ? 'audio/podcast' : 'video'} berbahasa Indonesia yang natural, lisan, dan mudah dipahami.`)
  L.push('')
  L.push('== DATA PROYEK ==')
  L.push(`Nama proyek: ${p.name}`)
  L.push(`Jenis konten: ${ct.label} · Platform: ${p.platforms.map(platformLabel).join(', ') || '-'}`)
  L.push(`Brief: ${p.brief.trim() || '(tidak ada brief tambahan)'}`)
  L.push('')
  L.push('== PENGATURAN NASKAH ==')
  L.push(`Gaya: ${st.label} – ${st.guide}`)
  L.push(`Durasi target: ${durationLabel(s)} (${b.range.min}–${b.range.max} detik).`)
  L.push(`Tempo voice-over: ${pace(s.pace).label} (± ${pace(s.pace).wps} kata/detik) → TOTAL kata yang diucapkan (hook + semua narasi + transisi + klimaks + penutup + CTA) harus ${b.min}–${b.max} kata.`)
  L.push(`Jumlah adegan narasi utama: ${scenes}.`)
  L.push('')
  if (res) {
    L.push(`== HASIL RESEARCH DEPARTMENT (${res.approved ? 'disetujui' : 'draf – belum disetujui'}) – SATU-SATUNYA SUMBER FAKTA ==`)
    L.push(clip(res.text, 9000))
  } else {
    L.push('== HASIL RESEARCH DEPARTMENT: BELUM ADA ==')
    L.push('Jangan menyebut fakta spesifik (angka, tahun, nama, tempat, kutipan) yang tidak ada di brief. Jika perlu, tulis penanda [perlu riset: …] di narasi.')
  }
  L.push('')
  L.push('== ATURAN WAJIB ==')
  L.push('1. JANGAN mengubah fakta dari hasil riset: angka, tahun, nama, tempat, dan urutan peristiwa harus sama persis. Jangan menambah fakta, angka, atau kutipan baru.')
  L.push('2. Poin berlabel LEGENDA, DUGAAN, atau OPINI wajib diucapkan dengan penanda (mis. "konon…", "menurut cerita rakyat…", "diduga…", "menurut sebagian peneliti…"). Poin bertanda ⚠ tidak boleh disampaikan sebagai kepastian.')
  L.push('3. Hook pembuka harus memancing rasa ingin tahu dalam ± 3 detik pertama (1–2 kalimat pendek).')
  L.push('4. Narasi utama dibagi per adegan. Setiap adegan (kecuali terakhir) punya "transition": kalimat jembatan yang mengalir ke adegan berikutnya.')
  L.push('5. Klimaks = puncak/temuan paling kuat; Penutup = refleksi/ringkasan singkat; CTA = ajakan yang relevan dengan platform.')
  L.push('6. Kalimat pendek, enak diucapkan, hindari jargon. "visual" dan "onScreen" singkat (untuk departemen Visual); tidak dihitung sebagai ucapan.')
  if (revision) {
    L.push('')
    L.push(`== REVISI: naskah versi sebelumnya (v${revision.prev.v}) ==`)
    L.push(clip(revision.prev.script ? JSON.stringify(revision.prev.script) : revision.prev.text, 12000))
    L.push('')
    L.push(`== CATATAN REVISI DARI PENGGUNA (wajib diikuti) – fokus: ${SECTION_LABEL[revision.section]} ==`)
    L.push(revision.note.trim())
    L.push(revision.section === 'all' ? 'Tulis ulang naskah LENGKAP versi baru.' : `Ubah terutama bagian "${SECTION_LABEL[revision.section]}"; pertahankan bagian lain kecuali perlu disesuaikan agar tetap mengalir. Kembalikan naskah LENGKAP.`)
    L.push('Aturan fakta tetap berlaku pada revisi.')
  }
  L.push('')
  L.push('== FORMAT JAWABAN ==')
  L.push('Balas HANYA dengan satu objek JSON valid, tanpa teks lain dan tanpa markdown:')
  L.push('{"title":"judul video","hook":{"narration":"…","onScreen":"…","visual":"…"},"scenes":[{"title":"…","narration":"…","onScreen":"…","visual":"…","transition":"…"}],"climax":{"narration":"…","onScreen":"…","visual":"…"},"closing":{"narration":"…"},"cta":{"narration":"…","onScreen":"…"},"factsUsed":["kutipan singkat poin riset yang dipakai"]}')
  return L.join('\n')
}
