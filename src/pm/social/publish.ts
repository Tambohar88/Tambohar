/**
 * STEP 12 – lapisan unggah ke platform (API resmi + OAuth).
 *
 * Penyedia unggah HANYA boleh dipasang lewat server perantara yang menyimpan token OAuth & client secret
 * (tidak pernah di halaman, tidak pernah password). Selama belum ada penyedia terdaftar, setiap platform
 * berstatus NOT CONNECTED dan unggah DITOLAK – tidak ada hasil palsu.
 *
 * Contoh pemasangan (server perantara sendiri):
 *   registerPublisher({ platform: 'youtube', status: () => ({ state: 'ready', detail: 'Kanal X' }),
 *     publish: async (post) => { const r = await fetch('/api/publish/youtube', {...}); return { url: (await r.json()).url } } })
 */
import type { ProviderStatus } from '../ai/types'
import { postHash } from './pack'
import { social } from './catalog'
import type { SocialPlatform, SocialPost } from './types'

export interface Publisher {
  platform: SocialPlatform
  status(): ProviderStatus
  /** unggah via API resmi; mengembalikan URL posting yang benar-benar dibuat platform,
   *  atau { queued: true } bila unggah dijalankan Claude dari antrean (hasil ditulis Claude ke posting) */
  publish(post: SocialPost, signal: AbortSignal): Promise<{ url: string } | { queued: true }>
}

const registry = new Map<SocialPlatform, Publisher>()
const subs = new Set<() => void>()
export function registerPublisher(p: Publisher) {
  registry.set(p.platform, p)
  subs.forEach((f) => f())
}
export const onPublishersChange = (f: () => void) => (subs.add(f), () => void subs.delete(f))

export function publisherStatus(platform: SocialPlatform): ProviderStatus {
  const p = registry.get(platform)
  if (p) return p.status()
  return { state: 'not-configured', detail: `NOT CONNECTED – ${social(platform).label} belum dihubungkan lewat OAuth (${social(platform).api}).` }
}
export const isConnected = (platform: SocialPlatform) => publisherStatus(platform).state === 'ready'
export const publisher = (platform: SocialPlatform) => registry.get(platform) ?? null

/**
 * Syarat wajib sebelum unggah. Mengembalikan alasan penolakan, atau null bila boleh.
 * - harus berstatus APPROVED oleh pengguna
 * - isi/media/akun/jadwal harus PERSIS sama dengan saat disetujui (sidik approvedHash)
 * - akun tujuan & video wajib ada
 * - platform harus tersambung (OAuth)
 */
export function publishBlocker(post: SocialPost): string | null {
  if (post.status !== 'approved') return 'Posting belum disetujui (APPROVE) oleh pengguna.'
  if (!post.approvedHash || post.approvedHash !== postHash(post)) return 'Isi posting berubah setelah disetujui – setujui ulang.'
  if (!post.account.trim()) return 'Akun tujuan belum diisi.'
  if (!post.media) return 'Video belum dipilih.'
  if (!isConnected(post.platform)) return `NOT CONNECTED – akun ${social(post.platform).label} belum dihubungkan lewat OAuth. Unggah tidak dijalankan.`
  return null
}
