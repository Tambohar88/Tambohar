/**
 * STEP 12 – Social Media Management & Approval System: model data.
 *
 * - Paket konten media sosial (judul YouTube, deskripsi, caption IG/TikTok, hashtag, ide thumbnail, kategori)
 *   dibuat Departemen Publikasi (Claude) dan disimpan per versi di projects/<id>/results/publikasi.
 * - Setiap rencana unggah = satu POSTING (posts/<id>) yang WAJIB disetujui pengguna (APPROVE) sebelum
 *   proses unggah boleh berjalan. Semua tindakan dicatat di `log`.
 * - Unggah hanya lewat API resmi (YouTube Data API, Instagram API Meta, TikTok Content Posting API) dengan OAuth.
 *   Bila belum tersambung → NOT CONNECTED, tidak ada unggah palsu.
 */
export type SocialPlatform = 'youtube' | 'instagram' | 'tiktok'

export interface ThumbnailIdea {
  concept: string
  /** teks besar di thumbnail (pendek) */
  textOverlay: string
  composition: string
  /** prompt gambar (EN) untuk generator gambar */
  imagePrompt: string
}

export interface SocialPack {
  youtube: {
    /** 3 opsi judul */
    titles: string[]
    /** judul terpilih (indeks pada titles) */
    pick: number
    description: string
    tags: string[]
    /** id kategori resmi YouTube (mis. 27 = Education) */
    categoryId: number
  }
  instagram: { caption: string; hashtags: string[] }
  tiktok: { caption: string; hashtags: string[] }
  thumbnails: ThumbnailIdea[]
  /** kategori konten internal (niche) */
  category: { primary: string; secondary: string; audience: string }
  /** saran waktu unggah – panduan umum, bukan data analitik */
  scheduleTips: string[]
}

export type SocialSection = 'all' | 'youtube' | 'instagram' | 'tiktok' | 'thumbnails'

export type PostStatus = 'pending' | 'revise' | 'approved' | 'cancelled' | 'uploading' | 'scheduled' | 'published' | 'failed' | 'manual'

export type PostAction =
  | 'created' | 'edited' | 'approved' | 'revise' | 'cancelled' | 'reopened' | 'rescheduled'
  | 'upload_blocked' | 'upload_started' | 'queued' | 'queue_cancelled' | 'scheduled' | 'published' | 'failed' | 'manual'

export interface PostLog {
  at: number
  action: PostAction
  note?: string
}

export interface PostMedia {
  productionId: string
  assetId: string
  posterId?: string
  aspect: '9:16' | '16:9'
  durationSec?: number
  name: string
  sizeBytes: number
}

export interface PostContent {
  /** YouTube */
  title?: string
  description?: string
  tags?: string[]
  categoryId?: number
  /** Instagram / TikTok */
  caption?: string
  hashtags: string[]
  thumbnail?: ThumbnailIdea | null
  privacy: 'public' | 'unlisted' | 'private'
}

export interface SocialPost {
  schema: 1
  id: string
  projectId: string
  projectName: string
  platform: SocialPlatform
  /** akun tujuan (handle/nama kanal) – BUKAN kredensial */
  account: string
  content: PostContent
  media: PostMedia | null
  /** waktu publikasi yang direncanakan (ms) */
  scheduledAt: number | null
  status: PostStatus
  /** sidik isi saat disetujui – isi berubah = persetujuan gugur */
  approvedHash?: string | null
  approvedAt?: number | null
  /** versi paket publikasi asal */
  packV?: number | null
  publishedUrl?: string | null
  error?: string | null
  /** hasil unggah YouTube oleh Claude (API resmi): id video, jadwal tayang yang DIKONFIRMASI YouTube */
  youtube?: YoutubeUpload | null
  log: PostLog[]
  createdAt: number
  updatedAt: number
}

export interface YoutubeUpload {
  videoId: string
  /** status privasi menurut YouTube setelah unggah */
  privacy: 'private' | 'unlisted' | 'public'
  /** jadwal tayang menurut YouTube (ms) – null bila langsung/ tanpa jadwal */
  publishAt: number | null
  uploadedAt: number
  /** peringatan dari pemeriksaan ulang di YouTube (mis. terkunci privat karena proyek API belum diaudit) */
  warning?: string | null
}

/** status sambungan OAuth yang DIPERIKSA Claude ke API resmi (bukan isian pengguna; tanpa token) */
export interface OAuthCheck {
  state: 'ready' | 'error'
  channelId?: string
  channelTitle?: string
  detail?: string
  checkedAt: number
}

/** akun tujuan per platform (hanya nama/handle; tidak ada password atau token di sini) */
export interface SocialAccount {
  schema: 1
  id: SocialPlatform
  handle: string
  note: string
  updatedAt: number
  oauth?: OAuthCheck | null
}
