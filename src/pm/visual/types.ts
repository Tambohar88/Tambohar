/** STEP 10 – AI Visual Production Department: storyboard & prompt siap pakai */

export type VisualStyle = 'sinematik' | 'dokumenter' | 'animasi-3d' | 'ilustrasi-2d' | 'anime' | 'arsip'
export type Aspect = '9:16' | '16:9' | '1:1' | '4:5'

export interface VisualSettings {
  style: VisualStyle
  aspect: Aspect
  /** panjang maksimum satu klip di generator video (detik) */
  clipSec: 5 | 8 | 10
}

export interface StyleGuide {
  look: string
  palette: string
  lighting: string
  lens: string
}

/** lembar karakter – deskripsi fisik dikunci & disisipkan apa adanya ke setiap prompt */
export interface Character {
  id: string
  name: string
  role: string
  /** deskripsi fisik tetap (EN): usia, wajah, rambut, pakaian, ciri khas */
  appearance: string
}

export interface Location {
  id: string
  name: string
  /** deskripsi latar (EN) */
  description: string
}

/** bagian visual per adegan yang ditulis Claude/pengguna (narasi & waktu berasal dari naskah) */
export interface SceneVisual {
  /** deskripsi visual (Bahasa Indonesia) */
  visual: string
  characters: string[]
  location: string
  /** prompt gambar / keyframe (EN) */
  imagePrompt: string
  /** prompt animasi / gerak (EN) */
  animationPrompt: string
  /** gerakan kamera (EN, mis. "slow push-in") */
  camera: string
  /** pencahayaan (EN) */
  lighting: string
  /** transisi visual ke adegan berikutnya */
  transition: string
  /** prompt per klip bila adegan lebih panjang dari satu klip generator (EN) */
  clips: string[]
}

export interface Storyboard {
  title: string
  styleGuide: StyleGuide
  characters: Character[]
  locations: Location[]
  /** urut sesuai adegan naskah; panjang = jumlah adegan naskah */
  scenes: SceneVisual[]
}

/** adegan hasil pembagian naskah (deterministik, dari estimasi voice-over) */
export interface SceneSlot {
  n: number
  key: string
  label: string
  start: number
  end: number
  duration: number
  /** narasi yang digunakan (persis dari naskah) */
  narration: string
  onScreen?: string
  /** arahan visual dari naskah */
  scriptVisual?: string
  /** jumlah klip generator yang dibutuhkan */
  clips: number
}

export interface VisualIssue {
  level: 'warn' | 'info'
  text: string
}
