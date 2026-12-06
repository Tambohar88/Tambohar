/**
 * STEP 11 – akses media di halaman: unggah klip (aset artifact), unduh hasil, pratinjau suara & musik.
 * Semua kapabilitas bisa `null` (mis. di luar claude.ai, atau di aplikasi iPhone untuk `tts`) → fitur
 * disembunyikan/diberi keterangan, tidak pernah dipalsukan.
 */
import { claudeUse } from '../ai/runtime'
import { MAX_UPLOAD, music as musicOf, UPLOAD_TYPES } from './catalog'
import type { MediaRef, MusicId, OwnVoice } from './types'

interface AssetsNS {
  upload(b: Blob, o?: { type?: string }): Promise<{ id: string; url: string; sizeBytes: number; contentType: string }>
  delete(ref: string): Promise<{ deleted: boolean }>
}
interface DownloadsNS {
  save(r: { filename: string; data: Blob | string }): Promise<{ status: string }>
}
export interface TtsNS {
  speak(text: string | { text: string; id?: string }[], o?: { rate?: number; language?: string }): Promise<{ playedMs: number }>
  stop(): Promise<void>
  onState(h: (e: { state: string; reason?: string }) => void): () => void
}

export const assetsNS = () => claudeUse<AssetsNS>('assets')
export const downloadsNS = () => claudeUse<DownloadsNS>('downloads')
export const claudeTTS = () => claudeUse<TtsNS>('tts')

/** URL tampilan aset dari id (berlaku di semua versi artifact) */
export const blobUrl = (id: string) => '/_blob/' + id

const errMsg = (code: string | undefined) =>
  code === 'too_large' ? 'File terlalu besar (maks. 20 MB).'
  : code === 'unsupported_type' ? 'Jenis file tidak didukung. Gunakan MP4/WebM atau JPG/PNG/WebP.'
  : code === 'quota_or_state' ? 'Penyimpanan artifact penuh – hapus hasil lama di Pustaka Produksi.'
  : code === 'rate_limited' ? 'Terlalu sering mengunggah – tunggu sebentar.'
  : code === 'not_granted' || code === 'capability_disabled' ? 'Unggah tidak tersedia di tampilan ini.'
  : 'Unggah gagal. Coba lagi.'

/** unggah klip/gambar adegan → aset artifact (tersimpan di server Claude, bisa dibuka dari iPhone) */
export async function uploadSceneMedia(file: File): Promise<MediaRef> {
  const type = UPLOAD_TYPES[file.type]
  if (!type) {
    if (file.type === 'video/quicktime') throw new Error('Video MOV (iPhone) belum didukung penyimpanan artifact. Simpan/ekspor sebagai MP4 lalu unggah lagi.')
    if (/heic|heif/i.test(file.type)) throw new Error('Foto HEIC belum didukung. Pilih format JPG/PNG.')
    throw new Error(errMsg('unsupported_type'))
  }
  if (file.size > MAX_UPLOAD) throw new Error(errMsg('too_large'))
  const a = await assetsNS()
  if (!a) throw new Error('Unggah hanya tersedia di claude.ai untuk pemilik/editor artifact.')
  try {
    const r = await a.upload(file, { type: file.type })
    return { assetId: r.id, type, name: file.name.slice(0, 80) || 'media', sizeBytes: r.sizeBytes, contentType: r.contentType }
  } catch (e) {
    throw new Error(errMsg((e as { code?: string })?.code))
  }
}

const AUDIO_EXT = /\.(m4a|mp3|wav|aac|caf|ogg|opus|webm|mp4)$/i

/**
 * Penyimpanan artifact hanya menerima gambar/video (bukan audio). Rekaman suara dibungkus jadi video
 * MP4/WebM kecil (layar hitam 2 fps + audio asli) di perangkat – diputar ulang real-time (selama durasi rekaman).
 */
async function audioToVideo(buf: AudioBuffer, onProgress?: (p: number) => void): Promise<Blob> {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ac = new AC()
  await ac.resume().catch(() => {})
  const dest = ac.createMediaStreamDestination()
  const src = ac.createBufferSource()
  src.buffer = buf
  src.connect(dest)
  const cv = document.createElement('canvas')
  cv.width = 64
  cv.height = 64
  const g = cv.getContext('2d')!
  const paint = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64) }
  paint()
  const stream = new MediaStream([...cv.captureStream(2).getVideoTracks(), ...dest.stream.getAudioTracks()])
  const mime = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m))
  if (!mime) throw new Error('Perangkat ini tidak bisa mengemas rekaman. Coba dari Safari iPhone terbaru.')
  const rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 160_000, videoBitsPerSecond: 50_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: mime.split(';')[0] }))))
  rec.start(1000)
  const t0 = ac.currentTime
  src.start()
  const tick = window.setInterval(() => { paint(); onProgress?.(Math.min(1, (ac.currentTime - t0) / buf.duration)) }, 500)
  await new Promise<void>((r) => (src.onended = () => r()))
  await new Promise((r) => setTimeout(r, 400))
  window.clearInterval(tick)
  rec.stop()
  const out = await done
  stream.getTracks().forEach((t) => t.stop())
  ac.close().catch(() => {})
  return out
}

/** unggah rekaman suara sendiri (Memo Suara iPhone m4a, mp3, wav…) sebagai narasi video */
export async function uploadVoiceRecording(file: File, onProgress?: (text: string) => void): Promise<OwnVoice> {
  if (!(file.type.startsWith('audio/') || AUDIO_EXT.test(file.name))) throw new Error('Pilih file rekaman suara (m4a dari Memo Suara, mp3 atau wav).')
  if (file.size > MAX_UPLOAD) throw new Error(errMsg('too_large'))
  const a = await assetsNS()
  if (!a) throw new Error('Unggah hanya tersedia di claude.ai untuk pemilik/editor artifact.')
  onProgress?.('Membaca rekaman…')
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ac = new AC()
  let buf: AudioBuffer
  try {
    buf = await ac.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error('Rekaman tidak bisa dibaca. Gunakan m4a (Memo Suara), mp3 atau wav.')
  } finally {
    ac.close().catch(() => {})
  }
  if (buf.duration < 2) throw new Error('Rekaman terlalu pendek.')
  if (buf.duration > 15 * 60) throw new Error('Rekaman maksimal 15 menit.')
  const durationSec = Math.round(buf.duration * 10) / 10
  const name = file.name.slice(0, 80) || 'rekaman'
  // 1) coba simpan apa adanya (kualitas asli)
  try {
    onProgress?.('Mengunggah…')
    const r = await a.upload(file, { type: file.type || 'audio/mp4' })
    return { assetId: r.id, name, sizeBytes: r.sizeBytes, contentType: r.contentType, durationSec }
  } catch (e) {
    const code = (e as { code?: string })?.code
    if (code !== 'unsupported_type' && code !== 'invalid_argument') throw new Error(errMsg(code))
  }
  // 2) penyimpanan menolak audio → bungkus jadi video (audio tetap utuh)
  const blob = await audioToVideo(buf, (p) => onProgress?.(`Mengemas rekaman… ${Math.round(p * 100)}%`))
  if (blob.size > MAX_UPLOAD) throw new Error(errMsg('too_large'))
  onProgress?.('Mengunggah…')
  try {
    const r = await a.upload(blob, { type: blob.type })
    return { assetId: r.id, name, sizeBytes: r.sizeBytes, contentType: r.contentType, durationSec }
  } catch (e) {
    throw new Error(errMsg((e as { code?: string })?.code))
  }
}

/** hapus aset (hanya atas tindakan pengguna) */
export async function deleteAsset(id: string): Promise<boolean> {
  const a = await assetsNS()
  if (!a) return false
  try {
    await a.delete(id)
    return true
  } catch {
    return false
  }
}

/** ambil satu file dari ZIP tanpa kompresi (stored) – paket dibuat worker tanpa kompresi */
export function zipEntry(buf: ArrayBuffer, name: string): Uint8Array | null {
  const v = new DataView(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66_000); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  if (eocd < 0) return null
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  for (let k = 0; k < count && p + 46 <= buf.byteLength; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) return null
    const method = v.getUint16(p + 10, true)
    const csize = v.getUint32(p + 20, true)
    const nlen = v.getUint16(p + 28, true)
    const xlen = v.getUint16(p + 30, true)
    const clen = v.getUint16(p + 32, true)
    const off = v.getUint32(p + 42, true)
    const n = dec.decode(new Uint8Array(buf, p + 46, nlen))
    if (n === name) {
      if (method !== 0) return null
      const ln = v.getUint16(off + 26, true)
      const lx = v.getUint16(off + 28, true)
      const start = off + 30 + ln + lx
      if (start + csize > buf.byteLength) return null
      return new Uint8Array(buf, start, csize)
    }
    p += 46 + nlen + xlen + clen
  }
  return null
}

/**
 * Tawarkan file ke pengguna. Di aplikasi Claude iOS muncul lembar bagikan (Simpan ke File, dsb.).
 * `entry` = ambil satu file dari dalam ZIP (mis. voice.mp3).
 */
export async function saveAsset(assetId: string, filename: string, entry?: string): Promise<'saved' | 'declined'> {
  const res = await fetch(blobUrl(assetId))
  if (!res.ok) throw new Error('File tidak ditemukan di penyimpanan (mungkin sudah dihapus).')
  let blob: Blob
  if (entry) {
    const part = zipEntry(await res.arrayBuffer(), entry)
    if (!part) throw new Error('Isi paket tidak dapat dibaca.')
    blob = new Blob([part.slice()], { type: entry.endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream' })
  } else blob = await res.blob()
  const d = await downloadsNS()
  if (d) {
    try {
      await d.save({ filename, data: blob })
      return 'saved'
    } catch (e) {
      const code = (e as { code?: string })?.code
      if (code === 'declined') return 'declined'
      if (code === 'host_unavailable') throw new Error('Aplikasi ini tidak bisa menyimpan file – buka artifact di browser.')
      throw new Error('Unduhan gagal (' + (code ?? 'galat') + ').')
    }
  }
  // di luar claude.ai (pengembangan): tautan unduhan biasa
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'saved'
}

// ---------------------------------------------------------------- pratinjau suara (perangkat)
/** suara bahasa Indonesia bawaan perangkat (iPhone: mis. "Damayanti") – hanya untuk pratinjau, tidak bisa diunduh */
export function deviceVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return []
  return speechSynthesis.getVoices().filter((v) => /^id([-_]|$)/i.test(v.lang))
}
export const hasDeviceSpeech = () => 'speechSynthesis' in window

const PITCH_VAL = { rendah: 0.8, normal: 1, tinggi: 1.25 } as const

/** ucapkan teks dengan suara perangkat (Web Speech API). Selesai → resolve. */
export function deviceSpeak(text: string, opt: { rate: number; pitch: keyof typeof PITCH_VAL; voice: string }, onEnd?: () => void): () => void {
  if (!hasDeviceSpeech()) {
    onEnd?.()
    return () => {}
  }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'id-ID'
  const vs = deviceVoices()
  // pilih suara sesuai gender bila nama suaranya memberi petunjuk (tidak semua perangkat punya keduanya)
  const female = /wanita|female|damayanti|gadis|ayu|siti/i
  const pick = vs.find((v) => (opt.voice.endsWith('wanita') ? female.test(v.name) : !female.test(v.name))) ?? vs[0]
  if (pick) u.voice = pick
  u.rate = Math.min(2, Math.max(0.5, opt.rate))
  u.pitch = PITCH_VAL[opt.pitch] * (opt.voice.endsWith('wanita') && !pick ? 1.2 : 1)
  u.onend = () => onEnd?.()
  u.onerror = () => onEnd?.()
  speechSynthesis.speak(u)
  return () => speechSynthesis.cancel()
}

// ---------------------------------------------------------------- pratinjau musik (WebAudio)
/** memainkan akor yang sama dengan musik worker (versi ringan) – mengembalikan fungsi stop */
export function playMusicPreview(id: MusicId, volume: number): () => void {
  const m = musicOf(id)
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!m.bpm || !AC) return () => {}
  const ctx = new AC()
  const master = ctx.createGain()
  master.gain.value = Math.max(0, Math.min(1, volume / 100)) * 0.5
  master.connect(ctx.destination)
  const bar = (60 / m.bpm) * 4
  const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
  let stopped = false
  const schedule = (t0: number) => {
    m.chords.forEach((ch, i) => {
      const t = t0 + i * bar
      for (const n of ch) {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = hz(n)
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(0.12 / ch.length, t + 0.5)
        g.gain.linearRampToValueAtTime(0, t + bar)
        o.connect(g).connect(master)
        o.start(t)
        o.stop(t + bar + 0.05)
      }
    })
  }
  let next = ctx.currentTime + 0.05
  schedule(next)
  next += bar * m.chords.length
  const timer = window.setInterval(() => {
    if (stopped) return
    if (ctx.currentTime > next - 1) {
      schedule(next)
      next += bar * m.chords.length
    }
  }, 300)
  return () => {
    stopped = true
    window.clearInterval(timer)
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
    window.setTimeout(() => ctx.close().catch(() => {}), 400)
  }
}
