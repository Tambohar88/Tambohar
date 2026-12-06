import { HEMAT_PREFIX, hematTail, isHemat } from '../tokenMode'
import type { AudioSettings, Intonation, MusicId, PitchLevel, ProdStatus, Resolution, TransitionId, VideoFormat, VideoSettings, VoiceId } from './types'
import { ARTIFACT_SLUG } from '../research/catalog'

/** mesin yang BENAR-BENAR dipakai worker (tools/production/render.py) */
export const ENGINE = {
  tts: 'Piper neural TTS (suara natural) + eSpeak NG/MBROLA (klasik) – offline bahasa Indonesia',
  video: 'ffmpeg (H.264/AAC MP4) + libass',
  music: 'Synth NEO – musik orisinal dibuat otomatis, bebas royalti',
  where: 'Dirender Claude di container cloud (Claude Code)',
}

export const VOICES: { id: VoiceId; label: string; desc: string }[] = [
  { id: 'natural-tegas', label: 'Wanita · Tegas', desc: 'Disarankan untuk Shorts – suara natural yang lebih cepat, mantap & jelas (gaya pembawa berita)' },
  { id: 'azure-ardi', label: 'Pria · Ardi (Azure)', desc: 'Suara pria Indonesia neural Microsoft Azure – natural & tegas. Perlu kunci Azure tersimpan di lingkungan render; tanpa itu otomatis memakai Wanita Tegas (dengan peringatan)' },
  { id: 'natural-wanita', label: 'Wanita · Natural', desc: 'Suara neural (Piper, id_ID news_tts) – lembut, jernih & mirip orang sungguhan' },
  { id: 'pria', label: 'Pria · Klasik', desc: 'MBROLA id1 – suara sintetis lama (robotik)' },
  { id: 'wanita', label: 'Wanita · Klasik', desc: 'MBROLA id1 dengan nada & formant dinaikkan (robotik)' },
]
export const PITCHES: { id: PitchLevel; label: string }[] = [
  { id: 'rendah', label: 'Rendah' },
  { id: 'normal', label: 'Normal' },
  { id: 'tinggi', label: 'Tinggi' },
]
export const INTONATIONS: { id: Intonation; label: string; desc: string }[] = [
  { id: 'datar', label: 'Datar', desc: 'rentang nada sempit – tenang, berita' },
  { id: 'normal', label: 'Normal', desc: 'rentang nada sedang' },
  { id: 'ekspresif', label: 'Ekspresif', desc: 'rentang nada lebar – storytelling' },
]
export const RATE_MIN = 0.7
export const RATE_MAX = 1.5
/** kata per detik mesin TTS pada kecepatan ×1 (diukur dari eSpeak NG 150 kpm) */
export const TTS_WPS = 2.4

export const DEFAULT_AUDIO: AudioSettings = { voice: 'natural-tegas', rate: 1, pitch: 'normal', intonation: 'normal' }

export function audioSettingsOf(p: { audioSettings?: AudioSettings }): AudioSettings {
  const a = p.audioSettings
  if (!a) return { ...DEFAULT_AUDIO }
  return {
    voice: VOICES.some((v) => v.id === a.voice) ? a.voice : 'natural-tegas',
    rate: clampRate(a.rate),
    pitch: PITCHES.some((x) => x.id === a.pitch) ? a.pitch : 'normal',
    intonation: INTONATIONS.some((x) => x.id === a.intonation) ? a.intonation : 'normal',
  }
}
export const clampRate = (r: unknown) => {
  const n = typeof r === 'number' && isFinite(r) ? r : 1
  return Math.round(Math.min(RATE_MAX, Math.max(RATE_MIN, n)) * 20) / 20
}

/** musik latar orisinal (disintesis worker; pratinjau di browser memakai akor yang sama) */
export const MUSIC: { id: MusicId; label: string; desc: string; bpm: number; chords: number[][] }[] = [
  { id: 'none', label: 'Tanpa musik', desc: '', bpm: 0, chords: [] },
  { id: 'tenang', label: 'Tenang', desc: 'pad lembut 72 BPM', bpm: 72, chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 52]] },
  { id: 'misteri', label: 'Misteri', desc: 'minor gelap 60 BPM + lonceng', bpm: 60, chords: [[45, 48, 52], [41, 45, 48], [50, 53, 57], [52, 57, 59]] },
  { id: 'semangat', label: 'Semangat', desc: 'mayor 112 BPM + ketukan', bpm: 112, chords: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]] },
  { id: 'dokumenter', label: 'Dokumenter', desc: 'hangat 80 BPM', bpm: 80, chords: [[50, 53, 57], [46, 50, 53], [41, 45, 48], [48, 52, 55]] },
]
export const music = (id: MusicId) => MUSIC.find((m) => m.id === id) ?? MUSIC[0]

/** transisi → filter xfade ffmpeg di worker; durasi tumpang-tindih (detik) */
export const TRANSITIONS: { id: TransitionId; label: string; sec: number; css: string }[] = [
  { id: 'potong', label: 'Potong (cut)', sec: 0, css: 'cut' },
  { id: 'fade', label: 'Fade', sec: 0.5, css: 'fade' },
  { id: 'larut', label: 'Larut (dissolve)', sec: 0.5, css: 'fade' },
  { id: 'hitam', label: 'Fade ke hitam', sec: 0.6, css: 'black' },
  { id: 'putih', label: 'Kilat putih', sec: 0.5, css: 'white' },
  { id: 'geser-kiri', label: 'Geser kiri', sec: 0.45, css: 'slide-left' },
  { id: 'geser-atas', label: 'Geser atas', sec: 0.45, css: 'slide-up' },
  { id: 'wipe', label: 'Wipe', sec: 0.45, css: 'wipe' },
  { id: 'lingkaran', label: 'Lingkaran', sec: 0.6, css: 'circle' },
  { id: 'zoom', label: 'Zoom', sec: 0.5, css: 'zoom' },
]
export const transition = (id: TransitionId) => TRANSITIONS.find((t) => t.id === id) ?? TRANSITIONS[1]

/** tebak transisi dari teks bebas storyboard (mis. "crossfade", "whip pan", "cut to black") */
export function transitionFromText(s: string | undefined): TransitionId {
  const t = (s ?? '').toLowerCase()
  if (!t.trim()) return 'fade'
  if (/black|hitam/.test(t)) return 'hitam'
  if (/white|flash|putih|kilat/.test(t)) return 'putih'
  if (/dissolve|larut|cross/.test(t)) return 'larut'
  if (/whip|slide|swipe|pan|geser/.test(t)) return 'geser-kiri'
  if (/wipe/.test(t)) return 'wipe'
  if (/iris|circle|lingkar/.test(t)) return 'lingkaran'
  if (/zoom|push|punch/.test(t)) return 'zoom'
  if (/match|cut|potong|hard/.test(t)) return 'potong'
  return 'fade'
}

export const FORMATS: { id: VideoFormat; label: string; use: string }[] = [
  { id: '9:16', label: 'Vertikal 9:16', use: 'Shorts · Reels · TikTok' },
  { id: '16:9', label: 'Horizontal 16:9', use: 'YouTube' },
]
export const RESOLUTIONS: { id: Resolution; label: string }[] = [
  { id: '1080p', label: '1080p (Full HD)' },
  { id: '720p', label: '720p (lebih kecil)' },
]
export const dims = (f: VideoFormat, r: Resolution) => {
  const s = r === '1080p' ? 1080 : 720
  const l = r === '1080p' ? 1920 : 1280
  return f === '9:16' ? { w: s, h: l } : { w: l, h: s }
}

export function defaultVideoSettings(platforms: string[]): VideoSettings {
  const vertical = platforms.some((p) => ['yt-shorts', 'tiktok', 'ig-reels'].includes(p))
  const horizontal = platforms.some((p) => ['youtube', 'facebook', 'website', 'linkedin', 'x'].includes(p))
  const formats: VideoFormat[] = vertical && horizontal ? ['9:16', '16:9'] : horizontal ? ['16:9'] : ['9:16']
  return { formats, resolution: '1080p', subtitles: true, music: 'none', musicVolume: 25, voice: true }
}

export const PROD_STATUS: Record<ProdStatus, { label: string; color: string }> = {
  queued: { label: 'Menunggu Claude', color: '#9aa3bd' },
  running: { label: 'Sedang dirender', color: '#1f8bff' },
  done: { label: 'Selesai', color: '#3cf08a' },
  failed: { label: 'Gagal', color: '#ff6b7d' },
}

/** batas unggah aset artifact (per file) */
export const MAX_UPLOAD = 20 * 1024 * 1024
export const UPLOAD_TYPES: Record<string, 'video' | 'image'> = {
  'video/mp4': 'video',
  'video/webm': 'video',
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
}

export const PRODUCTION_PROTOCOL_URL = 'https://github.com/Tambohar88/Tambohar/blob/main/docs/PRODUCTION_PROTOCOL.md'

/** perintah singkat yang disalin pengguna ke chat Claude (Claude yang punya container + ffmpeg) */
export const productionCommand = (j?: { id: string; title: string }) => {
  const what = j ? `dokumen production/${j.id} ("${j.title}")` : 'semua dokumen production berstatus queued (sekaligus)'
  if (isHemat()) return `${HEMAT_PREFIX}Jalankan produksi NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, ${what}. ${hematTail()}`
  return j
    ? `Jalankan produksi NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, dokumen production/${j.id} ("${j.title}"). Ikuti protokol ${PRODUCTION_PROTOCOL_URL}`
    : `Jalankan produksi NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, semua dokumen production berstatus queued. Ikuti protokol ${PRODUCTION_PROTOCOL_URL}`
}

export const fmtBytes = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB')
