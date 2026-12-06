/**
 * YouTube lewat antrean Claude: halaman TIDAK memegang token. Setelah posting di-APPROVE dan pengguna menekan
 * "Kirim ke YouTube", posting berstatus `uploading` (antrean). Claude (environment dengan YT_CLIENT_ID /
 * YT_CLIENT_SECRET / YT_REFRESH_TOKEN) mengunggah via videos.insert sebagai PRIVAT + publishAt, memeriksa hasilnya
 * di YouTube, lalu menulis status `scheduled`/`published`/`failed` + URL asli ke posting. Tidak ada hasil palsu.
 *
 * Status CONNECTED hanya bila Claude sudah memeriksa sambungan ke API resmi (accounts/youtube.oauth.state = ready).
 */
import type { ProviderStatus } from '../ai/types'
import type { Publisher } from './publish'
import type { SocialAccount, SocialPost } from './types'

/** jadwal minimal agar YouTube menerima publishAt dengan aman */
export const YT_MIN_LEAD_MS = 15 * 60 * 1000

export function youtubeQueuePublisher(account: () => SocialAccount | undefined): Publisher {
  return {
    platform: 'youtube',
    status(): ProviderStatus {
      const o = account()?.oauth
      if (o?.state === 'ready') return { state: 'ready', detail: `Tersambung ke kanal "${o.channelTitle ?? o.channelId ?? '?'}" · diperiksa Claude ${new Date(o.checkedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` }
      if (o?.state === 'error') return { state: 'not-configured', detail: `NOT CONNECTED – pemeriksaan terakhir gagal: ${o.detail ?? 'tanpa keterangan'}` }
      return { state: 'not-configured', detail: 'NOT CONNECTED – YouTube belum dihubungkan (OAuth di environment Claude) atau belum diperiksa Claude.' }
    },
    async publish() {
      return { queued: true }
    },
  }
}

/** rencana unggah yang akan dijalankan Claude untuk posting ini (ditampilkan sebelum dikirim) */
export function youtubePlan(x: Pick<SocialPost, 'scheduledAt' | 'content'>, now = Date.now()) {
  if (x.scheduledAt && x.scheduledAt - now >= YT_MIN_LEAD_MS)
    return { mode: 'scheduled' as const, text: `Diunggah PRIVAT lalu YouTube menayangkannya otomatis (publik) pada ${new Date(x.scheduledAt).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` }
  if (x.scheduledAt && x.scheduledAt > now)
    return { mode: 'too-soon' as const, text: 'Jadwal kurang dari 15 menit lagi – ubah jadwal (Edit) minimal 15 menit ke depan, atau kosongkan jadwal untuk tayang langsung.' }
  if (x.scheduledAt)
    return { mode: 'past' as const, text: 'Jadwal sudah lewat – ubah jadwal (Edit) atau kosongkan untuk tayang langsung.' }
  const p = x.content.privacy
  return { mode: 'now' as const, text: `Tanpa jadwal: diunggah langsung sebagai ${p === 'public' ? 'PUBLIK' : p === 'unlisted' ? 'TIDAK PUBLIK (unlisted)' : 'PRIVAT'}.` }
}

/** perintah yang disalin pengguna ke chat Claude */
export const youtubeCommand = (slug: string, x?: { id: string; projectName: string }) =>
  x
    ? `Unggah YouTube NEO AI STUDIO: artifact ${slug}, dokumen posts/${x.id} ("${x.projectName}"). Ikuti bagian "Unggah YouTube" di protokol produksi.`
    : `Cek koneksi YouTube NEO AI STUDIO: artifact ${slug}. Ikuti bagian "Unggah YouTube" di protokol produksi.`
