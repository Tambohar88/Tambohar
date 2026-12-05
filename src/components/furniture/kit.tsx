/**
 * Kit furnitur STEP 2: geometri & material bersama agar ratusan objek tetap ringan
 * (satu geometri unit di-skala per mesh, material dipakai ulang).
 */
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import { COLORS } from '../../config/layout'

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 16, 12),
  fan: new THREE.TorusGeometry(0.5, 0.09, 6, 28),
  plane: new THREE.PlaneGeometry(1, 1),
}

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
const neon = (c: string, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false })

export const MAT = {
  deskTop: std({ color: '#eef1f8', roughness: 0.22, metalness: 0.15 }),
  deskDark: std({ color: '#141726', roughness: 0.35, metalness: 0.75 }),
  carbon: std({ color: '#0c0d15', roughness: 0.5, metalness: 0.4 }),
  metal: std({ color: '#aab3c8', roughness: 0.2, metalness: 1 }),
  darkMetal: std({ color: '#2a2f42', roughness: 0.3, metalness: 0.9 }),
  bezel: std({ color: '#05060b', roughness: 0.25, metalness: 0.6 }),
  screenOff: std({ color: '#02030a', roughness: 0.08, metalness: 0.9 }),
  leatherBlack: std({ color: '#171925', roughness: 0.62, metalness: 0.05 }),
  leatherWhite: std({ color: '#e4e8f2', roughness: 0.5, metalness: 0.05 }),
  pcb: std({ color: '#0d1420', roughness: 0.6, metalness: 0.5 }),
  glass: std({
    color: '#9fd4ff',
    roughness: 0.04,
    metalness: 0.2,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  frosted: std({ color: '#b8c8ff', roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
  /* STEP 3 */
  fabricDark: std({ color: '#262a3f', roughness: 0.92, metalness: 0 }),
  fabricMid: std({ color: '#363b56', roughness: 0.9, metalness: 0 }),
  fabricBlue: std({ color: '#2f5bd9', roughness: 0.85, metalness: 0 }),
  fabricPurple: std({ color: '#7a3ad9', roughness: 0.85, metalness: 0 }),
  fabricCream: std({ color: '#e7dccb', roughness: 0.9, metalness: 0 }),
  wood: std({ color: '#8a5a3b', roughness: 0.6, metalness: 0.05 }),
  woodLight: std({ color: '#c08d62', roughness: 0.55, metalness: 0.05 }),
  ceramic: std({ color: '#f4f1ec', roughness: 0.35, metalness: 0 }),
  leaf: std({ color: '#2f8a57', roughness: 0.7, metalness: 0, side: THREE.DoubleSide }),
  leafDark: std({ color: '#1f6a43', roughness: 0.75, metalness: 0, side: THREE.DoubleSide }),
  soil: std({ color: '#3a2a1f', roughness: 1 }),
  chrome: std({ color: '#d9dee8', roughness: 0.12, metalness: 1 }),
  coffee: std({ color: '#3b2114', roughness: 0.25, metalness: 0.1 }),
  neonBlue: neon(COLORS.electricBlue),
  neonCyan: neon(COLORS.cyan),
  neonPurple: neon(COLORS.neonPurple),
  neonMagenta: neon(COLORS.magenta),
  neonWhite: neon('#dfe9ff', 1.6),
  /** dua kanal RGB yang berganti warna biru ↔ ungu (dianimasikan <RgbDriver/>) */
  rgbA: new THREE.MeshBasicMaterial({ color: COLORS.electricBlue, toneMapped: false }),
  rgbB: new THREE.MeshBasicMaterial({ color: COLORS.neonPurple, toneMapped: false }),
}

const cBlue = new THREE.Color(COLORS.electricBlue)
const cPurple = new THREE.Color(COLORS.neonPurple)
const cCyan = new THREE.Color(COLORS.cyan)

/** Menganimasikan siklus warna RGB bersama (satu kali per frame untuk semua PC). */
export function RgbDriver() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const k = (Math.sin(t * 0.9) + 1) / 2
    const j = (Math.sin(t * 0.9 + Math.PI) + 1) / 2
    MAT.rgbA.color.copy(cBlue).lerp(cPurple, k).multiplyScalar(2.4)
    MAT.rgbB.color.copy(cPurple).lerp(cCyan, j * 0.6).multiplyScalar(2.4)
  })
  return null
}

type V3 = [number, number, number]

interface PrimProps {
  p?: V3
  s?: V3
  r?: V3
  m: THREE.Material
  shadow?: boolean
}

/** Kotak unit yang di-skala */
export function B({ p = [0, 0, 0], s = [1, 1, 1], r, m, shadow }: PrimProps) {
  return <mesh geometry={GEO.box} material={m} position={p} scale={s} rotation={r} castShadow={shadow} receiveShadow={shadow} />
}
/** Silinder unit (diameter 1, tinggi 1) */
export function C({ p = [0, 0, 0], s = [1, 1, 1], r, m, lowPoly }: PrimProps & { lowPoly?: boolean }) {
  return <mesh geometry={lowPoly ? GEO.cyl8 : GEO.cyl} material={m} position={p} scale={s} rotation={r} />
}
export function S({ p = [0, 0, 0], s = [1, 1, 1], r, m }: PrimProps) {
  return <mesh geometry={GEO.sphere} material={m} position={p} scale={s} rotation={r} />
}

export function Group({ children, p, r }: { children: ReactNode; p?: V3; r?: V3 }) {
  return (
    <group position={p} rotation={r}>
      {children}
    </group>
  )
}
