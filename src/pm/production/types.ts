import type { DirectorInfo } from './director'
/**
 * STEP 11 – AI Audio & Video Production Studio: model data.
 *
 * Alur "semua dari Claude" (sama seperti riset STEP 8):
 * 1. Aplikasi menyusun PEKERJAAN PRODUKSI (status `queued`) di database cloud: production/<id>
 *    – berisi teks VO + pengaturan suara (audio) atau urutan adegan + pengaturan video (video).
 * 2. Claude di percakapan (container cloud dengan eSpeak NG + MBROLA + ffmpeg) mengambil pekerjaan,
 *    merender file NYATA, mengunggahnya sebagai aset artifact, lalu menulis `result` (status `done`).
 *    Protokol: docs/PRODUCTION_PROTOCOL.md · worker: tools/production/render.py
 * 3. Aplikasi memutar & menawarkan unduhan file asli itu (bisa dibuka dari iPhone).
 * Aplikasi TIDAK PERNAH membuat/menampilkan file hasil sendiri: hanya aset yang benar-benar ada.
 */
import type { K3dScene, KartunSettings } from './kartun'
export type ProdKind = 'audio' | 'video'
export type VideoStyle = 'standar' | 'kartun3d'
export type ProdStatus = 'queued' | 'running' | 'done' | 'failed'
export type VoiceId = 'azure-ardi' | 'natural-tegas' | 'natural-pria-tegas' | 'natural-pria' | 'natural-wanita' | 'pria' | 'wanita'
export type PitchLevel = 'rendah' | 'normal' | 'tinggi'
export type Intonation = 'datar' | 'normal' | 'ekspresif'
export type VideoFormat = '9:16' | '16:9'
export type Resolution = '1080p' | '720p'
export type MusicId = 'none' | 'tenang' | 'misteri' | 'semangat' | 'dokumenter'
export type TransitionId = 'potong' | 'fade' | 'larut' | 'hitam' | 'putih' | 'geser-kiri' | 'geser-atas' | 'wipe' | 'lingkaran' | 'zoom'

export interface AudioSettings {
  voice: VoiceId
  /** pengali kecepatan bicara 0,7–1,5 (1 = normal) */
  rate: number
  pitch: PitchLevel
  intonation: Intonation
}

export interface VoSegment {
  key: string
  label: string
  text: string
}

/** klip/gambar unggahan pengguna (aset artifact) */
export interface MediaRef {
  assetId: string
  type: 'video' | 'image'
  name: string
  sizeBytes: number
  contentType: string
}

export interface VideoScene {
  key: string
  label: string
  /** narasi yang diucapkan (dari naskah, tidak diubah) */
  narration: string
  /** teks subtitle (kosong = sama dengan narasi) */
  subtitle: string
  /** teks pada kartu judul bila tidak ada media */
  onScreen?: string
  /** durasi yang diinginkan (detik) – diperpanjang otomatis bila voice over lebih panjang */
  duration: number
  /** transisi MASUK ke adegan ini (adegan pertama diabaikan) */
  transition: TransitionId
  include: boolean
  media: MediaRef | null
  /** Kartun 3D: lokasi, kamera, tokoh & label adegan (kosong = tebakan otomatis) */
  k3d?: K3dScene
  /** storyboard Sutradara: deskripsi visual adegan (apa yang tampak & bergerak) */
  visual?: string
  /** latar sengaja sama dengan adegan sebelumnya (kesinambungan cerita) */
  continuity?: boolean
}

export interface VideoSettings {
  formats: VideoFormat[]
  resolution: Resolution
  subtitles: boolean
  music: MusicId
  /** 0–100 */
  musicVolume: number
  /** sertakan voice over TTS */
  voice: boolean
  /** gaya visual: standar (klip/gambar + kartu teks) atau kartun3d (dunia 3D + tokoh NEO) */
  style?: VideoStyle
  kartun?: KartunSettings
  /** sumber narasi: suara AI (bawaan) atau rekaman suara pengguna sendiri */
  voiceSource?: 'ai' | 'rekaman'
  /** rekaman naskah utuh (dipotong otomatis per adegan saat render) */
  ownVoice?: OwnVoice | null
}

export interface OwnVoice {
  assetId: string
  name: string
  sizeBytes: number
  contentType: string
  durationSec: number
}

/** rencana edit yang disimpan di proyek (bisa diubah kapan saja sebelum dirender) */
export interface VideoPlan {
  scenes: VideoScene[]
  settings: VideoSettings
  /** versi naskah / storyboard asal adegan */
  scriptV?: number
  storyboardV?: number
  /** hasil Sutradara Cerita (genre, tokoh, laporan pemeriksaan variasi, persetujuan) */
  director?: DirectorInfo
  updatedAt: number
}

export type ProdFileRole = 'audio-preview' | 'audio-pack' | 'video' | 'video-pack'

export interface ProdFile {
  /** id aset artifact (32 karakter) – file asli tersimpan di server Claude */
  assetId: string
  role: ProdFileRole
  format: 'm4a' | 'zip' | 'mp4'
  label: string
  name: string
  sizeBytes: number
  durationSec?: number
  aspect?: VideoFormat
  width?: number
  height?: number
  posterId?: string
  /** isi paket ZIP */
  contains?: string[]
  /** nama file MP3 di dalam ZIP (untuk unduhan MP3 langsung) */
  mp3Entry?: string
}

export interface ProdResult {
  files: ProdFile[]
  durationSec: number
  timeline: { key: string; label: string; start: number; end: number }[]
  engine: string
  warnings: string[]
  log: string[]
  renderSec?: number
  renderedAt: number
}

export interface ProductionJob {
  schema: 1
  id: string
  kind: ProdKind
  projectId: string | null
  projectName: string
  title: string
  status: ProdStatus
  createdAt: number
  updatedAt: number
  startedAt?: number | null
  finishedAt?: number | null
  worker?: string | null
  error?: string | null
  /** catatan saat meminta render ulang */
  note?: string | null
  audio: AudioSettings
  /** audio: bagian VO berurutan */
  segments?: VoSegment[]
  /** video: salinan rencana saat dikirim */
  video?: { settings: VideoSettings; scenes: VideoScene[] }
  scriptV?: number | null
  result?: ProdResult | null
  /** versi hasil tugas proyek yang dibuat dari pekerjaan ini */
  linkedV?: number | null
}
