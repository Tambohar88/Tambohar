import { useSyncExternalStore } from 'react'
import type { ZoneId } from '../config/layout'

/** Store kecil tanpa dependensi (cukup untuk tahap 1, mudah diganti zustand nanti). */
export interface StudioState {
  doorOpen: boolean
  doorAuto: boolean
  ceiling: boolean
  labels: boolean
  hoveredZone: ZoneId | null
  /** STEP 2: status daya monitor per workstation ('ws-1'..'ws-6', 'control') */
  monitors: Record<string, boolean>
  systemOnline: boolean
  /** objek yang dipilih (workstation id atau 'control') */
  selected: string | null
  hoveredItem: string | null
  /** STEP 3 */
  tvOn: boolean
  controllers: [boolean, boolean]
  /** waktu (ms) terakhir controller digetarkan */
  rumble: [number, number]
  coffee: CoffeeState
  loungeLight: LoungeLight
  relaxLight: RelaxLight
  /** STEP 4: waktu (ms) reaksi terakhir tiap robot (sapa / klik) */
  robotReact: Record<string, number>
  /** STEP 5: zona yang sedang dilihat kamera (null = seluruh studio) */
  activeZone: ZoneId | null
  /** STEP 5: notifikasi singkat hasil aksi */
  toast: { text: string; at: number } | null
  /** STEP 6: dashboard & pengaturan */
  quality: QualityMode
  /** tingkat grafis efektif (hasil adaptive graphics) */
  gfx: GfxLevel
  fps: number
  particles: boolean
  reflections: boolean
  autoRotate: boolean
  audioOn: boolean
  volume: number
  settingsOpen: boolean
  sidebarCollapsed: boolean
}

export type QualityMode = 'auto' | GfxLevel
export type GfxLevel = 'low' | 'medium' | 'high'

export type LoungeLight = 'rgb' | 'blue' | 'purple' | 'cyan' | 'magenta' | 'off'
export type RelaxLight = 'warm' | 'sunset' | 'soft' | 'lavender' | 'off'
export type Drink = 'Espresso' | 'Cappuccino' | 'Latte'
export interface CoffeeState {
  status: 'idle' | 'brewing' | 'ready'
  drink: Drink
  startedAt: number
  cups: number
}
export const BREW_SECONDS = 6

/** perangkat sentuh/mobile (iPhone, iPad termasuk iPadOS yang mengaku Mac, Android) */
export const IS_MOBILE =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

let state: StudioState = {
  doorOpen: false,
  doorAuto: true,
  ceiling: false,
  labels: true,
  hoveredZone: null,
  monitors: Object.fromEntries(['ws-1', 'ws-2', 'ws-3', 'ws-4', 'ws-5', 'ws-6', 'control'].map((id) => [id, true])),
  systemOnline: true,
  selected: null,
  hoveredItem: null,
  tvOn: true,
  controllers: [true, false],
  rumble: [0, 0],
  coffee: { status: 'idle', drink: 'Cappuccino', startedAt: 0, cups: 0 },
  loungeLight: 'rgb',
  relaxLight: 'warm',
  robotReact: {},
  activeZone: null,
  toast: null,
  quality: 'auto',
  gfx: IS_MOBILE ? 'medium' : 'high',
  fps: 60,
  particles: true,
  reflections: true,
  autoRotate: false,
  audioOn: false,
  volume: 0.6,
  settingsOpen: false,
  sidebarCollapsed: typeof window !== 'undefined' && window.innerWidth <= 1024 && window.innerWidth > 640,
}

/** STEP 5: tampilkan notifikasi singkat (umpan balik setiap interaksi). */
export function notify(text: string) {
  studio.set({ toast: { text, at: performance.now() } })
  notifyHook?.()
}
/** STEP 6: dipasang oleh mesin audio (bunyi notifikasi) */
let notifyHook: (() => void) | null = null
export const setNotifyHook = (fn: () => void) => (notifyHook = fn)

/** STEP 4: picu animasi reaksi robot (lompat, mata senang, dll.) */
export function reactRobot(id: string) {
  studio.set({ robotReact: { ...state.robotReact, [id]: performance.now() } })
}
/** 0..1 selama 1,6 detik setelah robot bereaksi, selain itu 0 */
export function reactionLevel(id: string, durationS = 1.6) {
  const t0 = state.robotReact[id]
  if (!t0) return 0
  const e = (performance.now() - t0) / 1000
  return e < durationS ? 1 - e / durationS : 0
}

/** STEP 3 helpers */
export function brewCoffee(drink?: Drink) {
  const c = state.coffee
  if (c.status === 'brewing') return
  studio.set({ coffee: { ...c, status: 'brewing', drink: drink ?? c.drink, startedAt: performance.now() } })
}
export function finishCoffee() {
  const c = state.coffee
  if (c.status === 'brewing') studio.set({ coffee: { ...c, status: 'ready', cups: c.cups + 1 } })
}
export function toggleController(i: 0 | 1) {
  const next: [boolean, boolean] = [...state.controllers]
  next[i] = !next[i]
  studio.set({ controllers: next })
}
export function rumbleController(i: 0 | 1) {
  const next: [number, number] = [...state.rumble]
  next[i] = performance.now()
  studio.set({ rumble: next })
}
export const LOUNGE_LIGHTS: LoungeLight[] = ['rgb', 'blue', 'purple', 'cyan', 'magenta', 'off']
export const RELAX_LIGHTS: RelaxLight[] = ['warm', 'sunset', 'soft', 'lavender', 'off']
export function cycleLoungeLight() {
  const i = LOUNGE_LIGHTS.indexOf(state.loungeLight)
  studio.set({ loungeLight: LOUNGE_LIGHTS[(i + 1) % LOUNGE_LIGHTS.length] })
}
export function cycleRelaxLight() {
  const i = RELAX_LIGHTS.indexOf(state.relaxLight)
  studio.set({ relaxLight: RELAX_LIGHTS[(i + 1) % RELAX_LIGHTS.length] })
}

/** Helper STEP 2 */
export function setMonitor(id: string, on: boolean) {
  studio.set({ monitors: { ...state.monitors, [id]: on } })
}
export function setAllMonitors(on: boolean) {
  studio.set({ monitors: Object.fromEntries(Object.keys(state.monitors).map((k) => [k, on])) })
}
/** Monitor benar-benar menyala bila daya-nya ON dan sistem ONLINE. */
export const isScreenOn = (s: StudioState, id: string) => s.systemOnline && !!s.monitors[id]
const listeners = new Set<() => void>()

export const studio = {
  get: () => state,
  set(patch: Partial<StudioState>) {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useStudio<T>(selector: (s: StudioState) => T): T {
  return useSyncExternalStore(studio.subscribe, () => selector(state))
}

/** Perintah kamera: diisi oleh <CameraRig/>, dipanggil oleh tombol HUD. */
export interface CameraCommands {
  zoomIn: () => void
  zoomOut: () => void
  rotate: (deg: number) => void
  reset: () => void
  focusZone: (id: ZoneId) => void
  topView: () => void
  /** STEP 2: fokus ke titik (x, z) dengan lebar area `span` meter */
  focusPoint: (x: number, z: number, span: number) => void
  /** STEP 5: kembali ke tampilan seluruh studio dengan arah kamera saat ini */
  overview: () => void
}

const noop = () => {}
export const cameraCommands: CameraCommands = {
  zoomIn: noop,
  zoomOut: noop,
  rotate: noop,
  reset: noop,
  focusZone: noop,
  topView: noop,
  focusPoint: noop,
  overview: noop,
}
