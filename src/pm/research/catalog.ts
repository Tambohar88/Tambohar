import type { ClaimKind, Reliability, ResearchCategory, ResearchStatus, SourceType } from './types'

export const CATEGORIES: { id: ResearchCategory; label: string; icon: string; color: string; guide: string }[] = [
  { id: 'sejarah', label: 'Sejarah Indonesia', icon: 'history', color: '#ffb03c', guide: 'Utamakan sumber akademik, arsip/pemerintah, museum. Cantumkan tahun & tokoh; bedakan catatan sejarah vs tradisi lisan.' },
  { id: 'misteri', label: 'Misteri & Legenda', icon: 'spark', color: '#a43cff', guide: 'Pisahkan tegas: fakta yang terdokumentasi, legenda/cerita rakyat, dugaan/teori, dan opini. Jangan sajikan legenda sebagai fakta.' },
  { id: 'teknologi', label: 'Teknologi', icon: 'workspace', color: '#38e1ff', guide: 'Utamakan sumber resmi (pembuat/standar), jurnal, media teknologi kredibel. Catat versi & tanggal karena cepat berubah.' },
  { id: 'fakta', label: 'Fakta Unik', icon: 'focus', color: '#3cf08a', guide: 'Setiap fakta unik wajib ditelusuri ke sumber asal; banyak "fakta unik" di internet keliru – tandai yang tidak bisa diverifikasi.' },
  { id: 'berita', label: 'Berita Terbaru', icon: 'cloud', color: '#ff3cf0', guide: 'Cantumkan tanggal terbit setiap berita; bandingkan ≥ 2 media berbeda; tandai jika peristiwa masih berkembang.' },
]
export const category = (id: ResearchCategory) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]

export const RESEARCH_STATUS: Record<ResearchStatus, { label: string; color: string }> = {
  queued: { label: 'Menunggu Claude', color: '#9aa3bd' },
  running: { label: 'Sedang diriset', color: '#1f8bff' },
  done: { label: 'Selesai', color: '#3cf08a' },
  failed: { label: 'Gagal', color: '#ff6b7d' },
}

export const CLAIM_META: Record<ClaimKind, { label: string; color: string; desc: string }> = {
  fakta: { label: 'Fakta', color: '#3cf08a', desc: 'Terdokumentasi sumber andal' },
  dugaan: { label: 'Dugaan', color: '#ffb03c', desc: 'Hipotesis/teori, belum terbukti' },
  legenda: { label: 'Legenda', color: '#a43cff', desc: 'Cerita rakyat / tradisi lisan' },
  opini: { label: 'Opini', color: '#38e1ff', desc: 'Pendapat/penafsiran pihak tertentu' },
}

export const RELIABILITY: Record<Reliability, { label: string; color: string }> = {
  tinggi: { label: 'Andal', color: '#3cf08a' },
  sedang: { label: 'Cukup', color: '#ffb03c' },
  rendah: { label: 'Lemah', color: '#ff6b7d' },
}

export const SOURCE_TYPE: Record<SourceType, string> = {
  akademik: 'Akademik', pemerintah: 'Pemerintah/arsip', museum: 'Museum/lembaga', ensiklopedia: 'Ensiklopedia', media: 'Media/berita', blog: 'Blog', lainnya: 'Lainnya',
}

/** id artifact ini – dipakai pada perintah yang disalin pengguna ke Claude */
export const ARTIFACT_SLUG = '86bf2271-1c2f-4eec-8775-044b601c1e2d'
export const PROTOCOL_URL = 'https://github.com/Tambohar88/Tambohar/blob/main/docs/RESEARCH_PROTOCOL.md'
