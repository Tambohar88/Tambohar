import type { Project } from '../types'
import type { DurationPresetId, ScriptSettings, ScriptStyle, VoicePace } from './types'

export const STYLES: { id: ScriptStyle; label: string; guide: string }[] = [
  { id: 'storytelling', label: 'Storytelling', guide: 'Alur cerita dengan tokoh/situasi, konflik, dan resolusi; buat penonton ikut merasakan.' },
  { id: 'sejarah', label: 'Sejarah', guide: 'Kronologis dan jelas: siapa, kapan, di mana, mengapa penting. Sebut tahun hanya jika ada di riset.' },
  { id: 'misteri', label: 'Misteri', guide: 'Bangun rasa penasaran bertahap, buka petunjuk satu per satu. Legenda & dugaan wajib diberi penanda.' },
  { id: 'dokumenter', label: 'Dokumenter', guide: 'Nada tenang dan berwibawa, berbasis bukti, beri ruang pada sudut pandang yang berbeda.' },
  { id: 'edukasi', label: 'Edukasi', guide: 'Jelaskan langkah demi langkah dengan analogi sederhana; akhiri dengan ringkasan poin penting.' },
  { id: 'teknologi', label: 'Teknologi', guide: 'Jelaskan cara kerja dan dampaknya tanpa jargon berlebihan; sebut versi/tanggal bila ada di riset.' },
  { id: 'fakta', label: 'Fakta Unik', guide: 'Rangkai fakta mengejutkan dengan ritme cepat; setiap fakta harus berasal dari riset.' },
]
export const style = (id: ScriptStyle) => STYLES.find((s) => s.id === id) ?? STYLES[0]

export const DURATIONS: { id: DurationPresetId; label: string; min: number; max: number; target: number }[] = [
  { id: '30', label: '30 detik', min: 27, max: 33, target: 30 },
  { id: '45', label: '45 detik', min: 41, max: 49, target: 45 },
  { id: '60-70', label: '60–70 detik', min: 60, max: 70, target: 65 },
  { id: '90', label: '90 detik', min: 83, max: 97, target: 90 },
  { id: 'custom', label: 'Lebih panjang', min: 0, max: 0, target: 0 },
]
export const CUSTOM_MIN = 100
export const CUSTOM_MAX = 3600

/** kecepatan bicara voice-over Bahasa Indonesia (kata per detik) */
export const PACES: { id: VoicePace; label: string; wps: number; desc: string }[] = [
  { id: 'lambat', label: 'Lambat', wps: 1.9, desc: '± 115 kata/menit – dokumenter, dramatis' },
  { id: 'normal', label: 'Normal', wps: 2.3, desc: '± 140 kata/menit – narasi umum' },
  { id: 'cepat', label: 'Cepat', wps: 2.7, desc: '± 160 kata/menit – video pendek energik' },
]
export const pace = (id: VoicePace) => PACES.find((p) => p.id === id) ?? PACES[1]

/** rentang durasi target dari pengaturan */
export function targetRange(s: ScriptSettings) {
  if (s.duration === 'custom') {
    const t = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(s.customSec || 0)))
    return { min: Math.round(t * 0.92), max: Math.round(t * 1.08), target: t }
  }
  const d = DURATIONS.find((x) => x.id === s.duration)!
  return { min: d.min, max: d.max, target: d.target }
}

export function durationLabel(s: ScriptSettings) {
  if (s.duration !== 'custom') return DURATIONS.find((x) => x.id === s.duration)!.label
  const t = targetRange(s).target
  return t % 60 ? `${Math.floor(t / 60)} mnt ${t % 60} dtk` : `${t / 60} menit`
}

/** naskah terstruktur dipakai untuk konten video & audio */
export const isScriptProject = (p: Project) => ['short-video', 'long-video', 'ad', 'podcast'].includes(p.contentType)

/** pengaturan default: dari pengaturan tersimpan, jika belum ada → dari durasi proyek */
export function settingsOf(p: Project): ScriptSettings {
  const d = p.durationSec ?? 60
  // pengaturan tersimpan dipakai selama durasi proyek tidak diubah dari formulir proyek
  if (p.script && (p.durationSec == null || targetRange(p.script).target === p.durationSec)) return p.script
  if (p.script) {
    const duration: DurationPresetId = d <= 35 ? '30' : d <= 50 ? '45' : d <= 75 ? '60-70' : d <= 95 ? '90' : 'custom'
    return { ...p.script, duration, customSec: duration === 'custom' ? d : p.script.customSec }
  }
  const duration: DurationPresetId = d <= 35 ? '30' : d <= 50 ? '45' : d <= 75 ? '60-70' : d <= 95 ? '90' : 'custom'
  return { style: 'storytelling', duration, customSec: duration === 'custom' ? d : 180, pace: d <= 95 ? 'cepat' : 'normal' }
}
