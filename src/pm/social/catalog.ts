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
  uploading: { label: 'Menunggu Claude mengunggah', color: '#1f8bff' },
  scheduled: { label: 'Terjadwal di YouTube', color: '#3cc8f0' },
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
  queued: 'Dikirim ke antrean unggah – menunggu Claude',
  queue_cancelled: 'Antrean unggah dibatalkan',
  scheduled: 'Terunggah ke YouTube – terjadwal tayang otomatis',
}

/** langkah resmi menghubungkan akun (OAuth) – ditampilkan saat NOT CONNECTED */
export const CONNECT_GUIDE: Record<SocialPlatform, { needs: string[]; steps: string[]; notes: string[]; docs: string }> = {
  youtube: {
    needs: [
      'Akun Google pemilik kanal YouTube',
      'Proyek Google Cloud (gratis) dengan "YouTube Data API v3" aktif',
      'OAuth Client ID tipe "Web application" + layar persetujuan OAuth',
      'Refresh token dari OAuth Playground Google (Anda login sendiri, tanpa password ke NEO)',
    ],
    steps: [
      'Buka console.cloud.google.com → buat proyek baru (mis. "NEO Upload") → menu "APIs & Services" → "Library" → cari "YouTube Data API v3" → Enable.',
      '"OAuth consent screen" / "Google Auth Platform" → User type: External → isi nama aplikasi & email Anda → di "Audience" tekan "Publish app" (status In production, agar token tidak kedaluwarsa 7 hari).',
      '"Credentials" → Create credentials → OAuth client ID → Web application → Authorized redirect URI: https://developers.google.com/oauthplayground → Create. Simpan Client ID & Client secret (jangan dikirim ke chat).',
      'Buka developers.google.com/oauthplayground → ikon ⚙️ → centang "Use your own OAuth credentials" → isi Client ID & secret.',
      'Di kotak scope ketik: https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly → Authorize APIs → login akun kanal → layar "Google hasn’t verified this app": Advanced → Go to … → Allow.',
      'Tekan "Exchange authorization code for tokens" → salin Refresh token.',
      'Di aplikasi Claude: menu environment sesi (judul sesi) → Edit → Environment variables → isi YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. Ketiganya HANYA diisi di sana – jangan ditempel ke chat.',
      'Mulai sesi Claude baru lalu kirim perintah "Cek koneksi YouTube NEO". Claude memeriksa ke API resmi; bila berhasil status di sini menjadi CONNECTED + nama kanal.',
    ],
    notes: [
      'NEO tidak pernah melihat password atau token. Token hanya ada di environment Claude dan dipakai Claude untuk unggah (videos.insert, upload resumable) setelah posting Anda APPROVE & kirim.',
      'Video diunggah sebagai PRIVAT dengan jadwal tayang → YouTube sendiri yang mempublikasikan tepat waktu, walau NEO & Claude tidak aktif.',
      'Proyek Google yang belum diaudit bisa dibatasi: video terkunci privat dan jadwal tayang tidak berlaku. Claude memeriksa hasilnya di YouTube & melaporkannya apa adanya; audit bisa diajukan lewat formulir YouTube API.',
      'Kuota gratis harian terbatas (beberapa unggahan per hari).',
    ],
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
