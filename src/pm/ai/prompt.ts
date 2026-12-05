import { contentType, formatDuration, platformLabel } from '../catalog'
import { deptById, DEPT_ORDER } from '../departments'
import type { DeptId, Project, ResultDoc, ResultVersion } from '../types'

const MAX_CTX = 6000 // karakter per hasil departemen lain yang disertakan

/** versi acuan sebuah departemen: yang disetujui, jika tidak ada → versi terbaru */
export function referenceVersion(p: Project, doc: ResultDoc | undefined): ResultVersion | null {
  if (!doc || !doc.versions.length) return null
  const t = p.tasks.find((x) => x.dept === doc.dept)
  const approved = t?.approvedV != null ? doc.versions.find((v) => v.v === t.approvedV) : null
  return approved ?? doc.versions[doc.versions.length - 1]
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '\n[…dipotong]' : s)

/**
 * Prompt lengkap untuk satu departemen. Claude tidak punya memori antar panggilan,
 * jadi semua konteks (brief proyek + hasil departemen sebelumnya + versi lama & catatan revisi) dikirim di sini.
 */
export function buildPrompt(p: Project, dept: DeptId, results: Partial<Record<DeptId, ResultDoc>>, revision?: { prev: ResultVersion; note: string }): string {
  const d = deptById(dept)
  const ct = contentType(p.contentType)
  const lines: string[] = []
  lines.push(`Kamu adalah Departemen ${d.name} di studio produksi konten "NEO AI STUDIO". Tugasmu: ${d.mission}`)
  lines.push('Tulis dalam Bahasa Indonesia yang jelas, terstruktur (judul bagian, daftar bernomor), siap dipakai tim. Langsung berikan hasil kerja tanpa basa-basi pembuka.')
  lines.push('')
  lines.push('== DATA PROYEK ==')
  lines.push(`Nama proyek: ${p.name}`)
  lines.push(`Jenis konten: ${ct.label}`)
  lines.push(`Platform tujuan: ${p.platforms.map(platformLabel).join(', ') || '-'}`)
  if (p.durationSec) lines.push(`Durasi target: ${formatDuration(p.durationSec)} (${p.durationSec} detik)`)
  lines.push(`Brief: ${p.brief.trim() || '(tidak ada brief tambahan)'}`)
  const myIdx = DEPT_ORDER.indexOf(dept)
  const prior = DEPT_ORDER.filter((id, i) => i < myIdx && p.tasks.some((t) => t.dept === id))
  for (const id of prior) {
    const ref = referenceVersion(p, results[id])
    if (!ref) continue
    const t = p.tasks.find((x) => x.dept === id)
    lines.push('')
    lines.push(`== HASIL DEPARTEMEN ${deptById(id).name.toUpperCase()} (${t?.approvedV === ref.v ? 'disetujui' : 'draf'}) ==`)
    lines.push(clip(ref.text, MAX_CTX))
  }
  lines.push('')
  lines.push('== TUGAS ==')
  lines.push(d.instructions(p))
  if (revision) {
    lines.push('')
    lines.push(`== REVISI: versi sebelumnya (v${revision.prev.v}) ==`)
    lines.push(clip(revision.prev.text, 12000))
    lines.push('')
    lines.push('== CATATAN REVISI DARI PENGGUNA (wajib diikuti) ==')
    lines.push(revision.note.trim())
    lines.push('Tulis ulang hasil LENGKAP versi baru yang sudah memperbaiki semua catatan di atas.')
  }
  return lines.join('\n')
}
