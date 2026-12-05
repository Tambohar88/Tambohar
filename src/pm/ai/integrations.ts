import type { ProviderStatus } from './types'
import { SOCIAL } from '../social/catalog'
import { isConnected } from '../social/publish'

/**
 * Integrasi API MEDIA per departemen (gambar, suara, video, unggah otomatis).
 * Antarmukanya sudah final; implementasi penyedia belum ada karena API-nya belum tersedia.
 * Statusnya ditampilkan jelas sebagai "Belum terhubung" – tidak ada hasil palsu.
 *
 * Cara menyambungkan nanti: buat objek yang memenuhi `MediaProvider`, panggil API melalui
 * server perantara (API key TIDAK boleh disimpan di halaman), lalu daftarkan dengan
 * `registerMediaProvider()`.
 */
export type MediaIntegrationId = 'image-gen' | 'video-gen' | 'tts' | 'video-render' | 'publish-api'

export interface MediaAsset {
  kind: 'image' | 'audio' | 'video' | 'link'
  url: string
  label: string
}

export interface MediaRequest {
  projectId: string
  /** teks sumber, mis. prompt gambar / skrip VO / edit decision list */
  input: string
  signal: AbortSignal
}

export interface MediaProvider {
  id: MediaIntegrationId
  status(): ProviderStatus
  generate(req: MediaRequest): Promise<MediaAsset[]>
}

export const MEDIA_INTEGRATIONS: { id: MediaIntegrationId; name: string; purpose: string; needs: string }[] = [
  { id: 'image-gen', name: 'Generator Gambar', purpose: 'Membuat gambar adegan & thumbnail dari prompt storyboard', needs: 'API generator gambar + server perantara' },
  { id: 'video-gen', name: 'Generator Video', purpose: 'Membuat klip video dari prompt animasi (mis. Google Flow/Veo, Runway, Kling)', needs: 'API generator video + server perantara' },
  { id: 'tts', name: 'Text-to-Speech', purpose: 'Voice over bahasa Indonesia (pria/wanita, kecepatan, nada, intonasi) → MP3/WAV', needs: 'Tersambung: eSpeak NG + MBROLA, dirender Claude di cloud (STEP 11)' },
  { id: 'video-render', name: 'Render Video', purpose: 'Menggabungkan klip, VO, musik & subtitle menjadi MP4 9:16 / 16:9 1080p', needs: 'Tersambung: ffmpeg, dirender Claude di cloud (STEP 11)' },
  { id: 'publish-api', name: 'Unggah ke Platform', purpose: 'Unggah ke YouTube / Instagram / TikTok setelah APPROVE (tab Publikasi)', needs: 'NOT CONNECTED – perlu OAuth resmi tiap platform lewat server perantara (YouTube Data API, Instagram API Meta, TikTok Content Posting API)' },
]

const registry = new Map<MediaIntegrationId, MediaProvider>()

export function registerMediaProvider(p: MediaProvider) {
  registry.set(p.id, p)
}

/**
 * STEP 11: TTS & render video NYATA lewat antrean produksi – Claude di percakapan merender di container cloud
 * (eSpeak NG + MBROLA, ffmpeg) lalu mengunggah file ke penyimpanan artifact. Tidak instan: menunggu Claude.
 */
const QUEUE_BACKED: Partial<Record<MediaIntegrationId, string>> = {
  tts: 'Antrean produksi → Claude merender di cloud (eSpeak NG + MBROLA id1). Buka Studio Audio di tugas Audio.',
  'video-render': 'Antrean produksi → Claude merender di cloud (ffmpeg, MP4 H.264/AAC). Buka Studio Video di tugas Editing.',
}

export function mediaStatus(id: MediaIntegrationId): ProviderStatus {
  if (QUEUE_BACKED[id]) return { state: 'ready', detail: QUEUE_BACKED[id]! }
  if (id === 'publish-api') {
    // STEP 12: status nyata per platform (registry penerbit OAuth) – tanpa penyambung = NOT CONNECTED
    const ready = SOCIAL.filter((s) => isConnected(s.id)).map((s) => s.label)
    return ready.length
      ? { state: 'ready', detail: `Tersambung: ${ready.join(', ')}. Unggah hanya setelah APPROVE.` }
      : { state: 'not-configured', detail: 'NOT CONNECTED – YouTube, Instagram & TikTok belum dihubungkan lewat OAuth. Posting tetap bisa disiapkan & disetujui di tab Publikasi, lalu diunggah manual.' }
  }
  const p = registry.get(id)
  return p ? p.status() : { state: 'not-configured', detail: 'Belum terhubung – API belum tersedia.' }
}

export function mediaProvider(id: MediaIntegrationId): MediaProvider | null {
  return registry.get(id) ?? null
}
