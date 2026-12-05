/** STEP 9 – AI Scriptwriting Department: model data naskah terstruktur */

export type ScriptStyle = 'storytelling' | 'sejarah' | 'misteri' | 'dokumenter' | 'edukasi' | 'teknologi' | 'fakta'
export type DurationPresetId = '30' | '45' | '60-70' | '90' | 'custom'
export type VoicePace = 'lambat' | 'normal' | 'cepat'

export interface ScriptSettings {
  style: ScriptStyle
  duration: DurationPresetId
  /** detik, dipakai jika duration = 'custom' */
  customSec: number
  pace: VoicePace
}

export interface ScriptScene {
  title: string
  /** teks yang diucapkan voice-over */
  narration: string
  /** teks singkat di layar (opsional) */
  onScreen?: string
  /** arahan visual singkat untuk departemen Visual (opsional) */
  visual?: string
  /** kalimat/teknik transisi menuju adegan berikutnya */
  transition?: string
}

export interface ScriptPart {
  narration: string
  onScreen?: string
  visual?: string
}

export interface ScriptDoc {
  title: string
  hook: ScriptPart
  scenes: ScriptScene[]
  climax: ScriptPart
  closing: ScriptPart
  cta: ScriptPart
  /** poin hasil riset yang dipakai (dikutip dari Research Department) */
  factsUsed: string[]
}

export type SectionKey = 'hook' | 'scenes' | 'climax' | 'closing' | 'cta'

export interface TimedSegment {
  key: string
  label: string
  start: number
  end: number
  words: number
}

export interface VoEstimate {
  words: number
  seconds: number
  wps: number
  segments: TimedSegment[]
  target: { min: number; max: number; target: number } | null
  /** 'pas' | 'kurang' | 'lebih' terhadap target */
  fit: 'pas' | 'kurang' | 'lebih' | null
}

export interface FactIssue {
  level: 'warn' | 'info'
  text: string
}
