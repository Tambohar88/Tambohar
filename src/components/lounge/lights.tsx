import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { notify, studio, type LoungeLight, type RelaxLight } from '../../state/store'

/** Material neon khusus area lounge & relax — warnanya mengikuti mode lampu yang dipilih. */
export const LIGHT_MAT = {
  loungeA: new THREE.MeshBasicMaterial({ color: COLORS.electricBlue, toneMapped: false }),
  loungeB: new THREE.MeshBasicMaterial({ color: COLORS.neonPurple, toneMapped: false }),
  loungeGlow: new THREE.MeshBasicMaterial({
    color: COLORS.electricBlue,
    toneMapped: false,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  warm: new THREE.MeshBasicMaterial({ color: '#ffb36b', toneMapped: false }),
  warmShade: new THREE.MeshStandardMaterial({
    color: '#f3e6d2',
    emissive: '#ffb36b',
    emissiveIntensity: 0.9,
    roughness: 0.7,
    transparent: true,
    opacity: 0.95,
  }),
}

export const LOUNGE_LIGHT_INFO: Record<LoungeLight, { label: string; colors: [string, string] }> = {
  rgb: { label: 'RGB Siklus', colors: [COLORS.electricBlue, COLORS.neonPurple] },
  blue: { label: 'Biru', colors: [COLORS.electricBlue, '#3d6bff'] },
  purple: { label: 'Ungu', colors: [COLORS.neonPurple, '#7b3cff'] },
  cyan: { label: 'Cyan', colors: [COLORS.cyan, '#1fb8ff'] },
  magenta: { label: 'Magenta', colors: [COLORS.magenta, '#c43cff'] },
  off: { label: 'Mati', colors: ['#000000', '#000000'] },
}
export const RELAX_LIGHT_INFO: Record<RelaxLight, { label: string; color: string; intensity: number }> = {
  warm: { label: 'Hangat', color: '#ffb36b', intensity: 1 },
  sunset: { label: 'Senja', color: '#ff7a45', intensity: 0.95 },
  soft: { label: 'Putih lembut', color: '#ffe6c4', intensity: 1 },
  lavender: { label: 'Lavender', color: '#c49bff', intensity: 0.9 },
  off: { label: 'Mati', color: '#000000', intensity: 0 },
}

const ca = new THREE.Color()
const cb = new THREE.Color()
const blue = new THREE.Color(COLORS.electricBlue)
const purple = new THREE.Color(COLORS.neonPurple)
const target = { a: new THREE.Color(), b: new THREE.Color(), warm: new THREE.Color(), k: 1 }
/** warna lampu terkini, dibaca oleh point light lounge/relax */
export const LIVE = { loungeA: new THREE.Color(), loungeB: new THREE.Color(), warm: new THREE.Color('#ffb36b'), warmK: 1, loungeK: 1 }

/** Menghitung warna lampu tiap frame dengan transisi halus antar-mode. */
export function LightModeDriver() {
  useFrame(({ clock }, dt) => {
    const s = studio.get()
    const t = clock.elapsedTime
    if (s.loungeLight === 'rgb') {
      const k = (Math.sin(t * 1.1) + 1) / 2
      target.a.copy(blue).lerp(purple, k)
      target.b.copy(purple).lerp(blue, k)
    } else {
      const [a, b] = LOUNGE_LIGHT_INFO[s.loungeLight].colors
      target.a.set(a)
      target.b.set(b)
    }
    const r = RELAX_LIGHT_INFO[s.relaxLight]
    target.warm.set(r.color)
    const f = 1 - Math.exp(-6 * dt)
    LIVE.loungeA.lerp(target.a, f)
    LIVE.loungeB.lerp(target.b, f)
    LIVE.warm.lerp(target.warm, f)
    LIVE.loungeK = THREE.MathUtils.lerp(LIVE.loungeK, s.loungeLight === 'off' ? 0 : 1, f)
    LIVE.warmK = THREE.MathUtils.lerp(LIVE.warmK, r.intensity, f)

    LIGHT_MAT.loungeA.color.copy(ca.copy(LIVE.loungeA).multiplyScalar(2.4))
    LIGHT_MAT.loungeB.color.copy(cb.copy(LIVE.loungeB).multiplyScalar(2.4))
    LIGHT_MAT.loungeGlow.color.copy(LIVE.loungeA)
    LIGHT_MAT.warm.color.copy(LIVE.warm).multiplyScalar(2.2)
    LIGHT_MAT.warmShade.emissive.copy(LIVE.warm)
    LIGHT_MAT.warmShade.emissiveIntensity = 0.15 + 0.9 * LIVE.warmK
  })
  return null
}

/** Klik lampu → ganti warna ke mode berikutnya. */
export function cycleLight(area: 'lounge' | 'relax') {
  return () => {
    const s = studio.get()
    if (area === 'lounge') {
      const list = Object.keys(LOUNGE_LIGHT_INFO) as LoungeLight[]
      const next = list[(list.indexOf(s.loungeLight) + 1) % list.length]
      studio.set({ loungeLight: next })
      notify('Lampu Gaming Lounge: ' + LOUNGE_LIGHT_INFO[next].label)
    } else {
      const list = Object.keys(RELAX_LIGHT_INFO) as RelaxLight[]
      const next = list[(list.indexOf(s.relaxLight) + 1) % list.length]
      studio.set({ relaxLight: next })
      notify('Lampu Relaxing Corner: ' + RELAX_LIGHT_INFO[next].label)
    }
  }
}
