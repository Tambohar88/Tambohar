import type { PlatformId, Project } from '../types'
import type { PostStatus, SocialPlatform } from './types'

export const SOCIAL: { id: SocialPlatform; label: string; color: string; aspect: '9:16' | '16:9'; api: string; from: PlatformId[] }[] = [
  { id: 'youtube', label: 'YouTube', color: '#ff4e45', aspect: '16:9', api: 'YouTube Data API v3 (videos.insert)', from: ['youtube', 'yt-shorts'] },
  { id: 'instagram', label: 'Instagram', color: '#e1306c', aspect: '9:16', api: 'Instagram API Meta (Content Publishing – Reels)', from: ['ig-reels', 'ig-feed'] },
  { id: 'tiktok', label: 'TikTok', color: '#25f4ee', aspect: '9:16', api: 'TikTok Content Posting API', from: ['tiktok'] },
]
export const social = (id: SocialPlatform) => SOCIAL.find((s) => s.id === id) ?? SOCIAL[0]

/** platform media sosial yang dipilih di proyek */
export const socialOf = (p: Project): SocialPlatform[] => SOCIAL.filter((s) => s.from.some((f) => p.platforms.includes(f))).map((s) => s.id)
export const isSocialProject = (p: Project) => socialOf(p).length > 0
/** YouTube Shorts saja (tanpa YouTube biasa) → video vertikal */
export const ytAspect = (p: Project): '9:16' | '16:9' => (p.platforms.includes('youtube') ? '16:9' : '9:16')

/** batas resmi tiap platform (dicek sebelum persetujuan) */
export const LIMITS = {
  ytTitle: 100,
  ytDescription: 5000,
  ytTagsChars: 500,
  igCaption: 2200,
  igHashtags: 30,
  ttCaption: 2200,
}

/** kategori video resmi YouTube (videoCategories, wilayah ID) */
export const YT_CATEGORIES: { id: number; label: string }[] = [
  { id: 1, label: 'Film & Animasi' },
  { id: 2, label: 'Otomotif' },
  { id: 10, label: 'Musik' },
  { id: 15, label: 'Hewan' },
  { id: 17, label: 'Olahraga' },
  { id: 19, label: 'Perjalanan & Acara' },
  { id: 20, label: 'Game' },
  { id: 22, label: 'Orang & Blog' },
  { id: 23, label: 'Komedi' },
  { id: 24, label: 'Hiburan' },
  { id: 25, label: 'Berita & Politik' },
  { id: 26, label: 'Gaya & Tips' },
  { id: 27, label: 'Pendidikan' },
  { id: 28, label: 'Sains & Teknologi' },
  { id: 29, label: 'Nonprofit & Aktivisme' },
]
export const ytCategory = (id: number | undefined) => YT_CATEGORIES.find((c) => c.id === id)

export const POST_STATUS: Record<PostStatus, { label: string; color: string }> = {
  pending: { label: 'Menunggu persetujuan', color: '#ffb03c' },
  revise: { label: 'Perlu revisi', color: '#ff8a3c' },
  approved: { label: 'Disetujui', color: '#a43cff' },
  cancelled: { label: 'Dibatalkan', color: '#7d8299' },
  uploading: { label: 'Mengunggah', color: '#1f8bff' },
  published: { label: 'Terunggah (API)', color: '#3cf08a' },
  failed: { label: 'Unggah gagal', color: '#ff6b7d' },
  manual: { label: 'Diunggah manual', color: '#3cf08a' },
}

export const ACTION_LABEL: Record<string, string> = {
  created: 'Dibuat – menunggu persetujuan',
  edited: 'Isi diubah',
  approved: 'APPROVE – disetujui pengguna',
  revise: 'REVISE – diminta revisi',
  cancelled: 'CANCEL – dibatalkan',
  reopened: 'Dibuka lagi',
  rescheduled: 'Jadwal diubah',
  upload_blocked: 'Unggah ditahan',
  upload_started: 'Unggah dimulai',
  published: 'Terunggah',
  failed: 'Unggah gagal',
  manual: 'Ditandai diunggah manual',
}

/** langkah resmi menghubungkan akun (OAuth) – ditampilkan saat NOT CONNECTED */
export const CONNECT_GUIDE: Record<SocialPlatform, { needs: string[]; steps: string[]; notes: string[]; docs: string }> = {
  youtube: {
    needs: ['Akun Google pemilik kanal', 'Proyek Google Cloud dengan YouTube Data API v3 aktif', 'OAuth client + layar persetujuan OAuth (scope youtube.upload)', 'Server perantara untuk menyimpan token & client secret'],
    steps: [
      'Buat proyek di Google Cloud Console → aktifkan "YouTube Data API v3".',
      'Atur OAuth consent screen, buat OAuth Client ID (Web), tambahkan URL redirect server perantara.',
      'Login lewat OAuth dari server perantara → izinkan scope youtube.upload (bukan password).',
      'Server menyimpan refresh token secara aman, lalu mengunggah dengan videos.insert (upload resumable) setelah posting di-APPROVE.',
    ],
    notes: ['Proyek API yang belum lolos audit Google hanya bisa mengunggah video sebagai privat.', 'Kuota API harian terbatas; satu unggahan memakai kuota besar.'],
    docs: 'https://developers.google.com/youtube/v3/docs/videos/insert',
  },
  instagram: {
    needs: ['Akun Instagram profesional (Bisnis atau Kreator)', 'Aplikasi di Meta for Developers dengan Instagram API', 'Izin instagram_business_basic & instagram_business_content_publish (App Review untuk produksi)', 'Video di URL publik yang bisa diambil server Meta', 'Server perantara untuk token'],
    steps: [
      'Ubah akun Instagram menjadi akun profesional.',
      'Buat aplikasi di Meta for Developers → tambahkan produk Instagram API, atur Login dengan OAuth.',
      'Login lewat OAuth → setujui izin publikasi konten (bukan password).',
      'Setelah APPROVE: server membuat media container (REELS, video_url publik) lalu memanggil media_publish.',
    ],
    notes: ['Hanya akun profesional yang didukung API publikasi.', 'Ada batas jumlah posting via API per 24 jam.'],
    docs: 'https://developers.facebook.com/docs/instagram-platform/content-publishing',
  },
  tiktok: {
    needs: ['Akun TikTok', 'Aplikasi di TikTok for Developers dengan Login Kit + Content Posting API', 'Scope video.publish (Direct Post) atau video.upload (kirim ke draf)', 'Server perantara untuk token'],
    steps: [
      'Daftar di TikTok for Developers → buat aplikasi, tambahkan Login Kit & Content Posting API.',
      'Login lewat OAuth → izinkan scope video.publish / video.upload (bukan password).',
      'Sebelum unggah, server membaca creator_info (pilihan privasi yang diizinkan akun).',
      'Setelah APPROVE: server menginisialisasi unggahan lalu mengirim file video.',
    ],
    notes: ['Aplikasi yang belum diaudit TikTok hanya bisa memposting sebagai privat (SELF_ONLY).', 'Pengguna harus menyetujui isi & privasi tiap posting – sudah dipenuhi oleh tombol APPROVE.'],
    docs: 'https://developers.tiktok.com/doc/content-posting-api-get-started',
  },
}

/** waktu lokal "YYYY-MM-DDTHH:mm" untuk input datetime-local */
export const toLocalInput = (ms: number | null) => {
  if (!ms) return ''
  const d = new Date(ms)
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}
export const fromLocalInput = (s: string): number | null => {
  if (!s) return null
  const t = new Date(s).getTime()
  return Number.isFinite(t) ? t : null
}
export const fmtWhen = (ms: number | null) =>
  ms ? new Date(ms).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Belum dijadwalkan'
