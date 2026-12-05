import type { ProviderStatus } from './types'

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
  { id: 'tts', name: 'Text-to-Speech', purpose: 'Merekam voice over dari skrip VO', needs: 'API TTS + server perantara' },
  { id: 'video-render', name: 'Render Video', purpose: 'Menyusun klip, VO, musik & subtitle menjadi file video', needs: 'API/servis render video' },
  { id: 'publish-api', name: 'Unggah ke Platform', purpose: 'Mengunggah & menjadwalkan posting otomatis', needs: 'Akses API resmi tiap platform (OAuth)' },
]

const registry = new Map<MediaIntegrationId, MediaProvider>()

export function registerMediaProvider(p: MediaProvider) {
  registry.set(p.id, p)
}

export function mediaStatus(id: MediaIntegrationId): ProviderStatus {
  const p = registry.get(id)
  return p ? p.status() : { state: 'not-configured', detail: 'Belum terhubung – API belum tersedia.' }
}

export function mediaProvider(id: MediaIntegrationId): MediaProvider | null {
  return registry.get(id) ?? null
}
