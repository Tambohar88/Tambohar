/**
 * STEP 7 – AI Project Manager: model data.
 * Satu proyek = satu dokumen (meta + tugas per departemen + riwayat).
 * Hasil tiap tahap disimpan terpisah (satu dokumen per departemen, berisi semua versi/revisi)
 * agar dokumen proyek tetap kecil.
 */
export type ProjectStatus = 'pending' | 'in_progress' | 'review' | 'approved' | 'completed'
export type TaskStatus = 'pending' | 'in_progress' | 'review' | 'approved'
export type DeptId = 'riset' | 'naskah' | 'visual' | 'audio' | 'editing' | 'publikasi'
export type ContentTypeId = 'short-video' | 'long-video' | 'ad' | 'podcast' | 'carousel' | 'article'
export type PlatformId =
  | 'youtube' | 'yt-shorts' | 'tiktok' | 'ig-reels' | 'ig-feed' | 'facebook' | 'x' | 'linkedin' | 'spotify' | 'website'

export interface Task {
  dept: DeptId
  status: TaskStatus
  /** jumlah versi hasil yang tersimpan (0 = belum ada hasil) */
  versions: number
  /** versi yang disetujui (null = belum) */
  approvedV: number | null
  updatedAt: number
  /** pesan galat terakhir (mis. izin Claude ditolak) */
  lastError?: string | null
}

export type HistoryType =
  | 'created' | 'edited' | 'run' | 'result' | 'manual' | 'revision' | 'approved' | 'reopened' | 'completed' | 'error' | 'restored' | 'research' | 'production' | 'social'

export interface HistoryEntry {
  at: number
  type: HistoryType
  dept?: DeptId
  text: string
}

import type { ScriptDoc, ScriptSettings } from './script/types'
import type { SceneSlot, Storyboard, VisualSettings } from './visual/types'
import type { AudioSettings, VideoPlan } from './production/types'
import type { SocialPack } from './social/types'

export interface Project {
  schema: 1
  id: string
  name: string
  contentType: ContentTypeId
  platforms: PlatformId[]
  /** durasi target dalam detik (null untuk konten non-video/audio) */
  durationSec: number | null
  brief: string
  createdAt: number
  updatedAt: number
  completedAt: number | null
  /** disimpan agar mudah difilter; selalu = deriveStatus(project) */
  status: ProjectStatus
  tasks: Task[]
  history: HistoryEntry[]
  /** STEP 9: pengaturan Departemen Naskah (gaya, durasi, tempo VO) */
  script?: ScriptSettings
  /** STEP 10: pengaturan Departemen Produksi Visual (gaya, rasio, panjang klip) */
  visual?: VisualSettings
  /** STEP 11: pengaturan suara (TTS) proyek */
  audioSettings?: AudioSettings
  /** STEP 11: rencana edit video (urutan adegan, durasi, transisi, subtitle, musik, format) */
  videoPlan?: VideoPlan
}

export type ResultSource = 'claude' | 'manual' | 'research' | 'production'

export interface ResultVersion {
  v: number
  text: string
  source: ResultSource
  createdAt: number
  /** catatan revisi yang menghasilkan versi ini */
  note?: string
  /** model/tier yang menjawab (untuk sumber 'claude') */
  model?: string
  truncated?: boolean
  /** STEP 8: id permintaan riset asal (sumber 'research') */
  researchId?: string
  /** STEP 9: naskah terstruktur (hook, adegan, transisi, klimaks, penutup, CTA) */
  script?: ScriptDoc
  /** pengaturan yang dipakai saat versi ini dibuat */
  scriptSettings?: ScriptSettings
  /** jawaban AI tidak bisa dibaca sebagai naskah terstruktur */
  scriptError?: string
  /** STEP 10: storyboard terstruktur + prompt (disimpan di proyek) */
  storyboard?: Storyboard
  visualSettings?: VisualSettings
  /** adegan & durasi hasil pembagian naskah saat storyboard dibuat */
  slots?: SceneSlot[]
  /** versi naskah yang dipakai */
  scriptV?: number
  storyboardError?: string
  /** STEP 11: pekerjaan produksi (file audio/video nyata) asal versi ini */
  productionId?: string
  /** STEP 12: paket konten media sosial (judul YT, deskripsi, caption IG/TikTok, hashtag, ide thumbnail, kategori) */
  social?: SocialPack
  socialError?: string
}

export interface ResultDoc {
  dept: DeptId
  versions: ResultVersion[]
}
