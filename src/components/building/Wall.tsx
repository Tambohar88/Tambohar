import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDING, COLORS, type Opening, type WallDef } from '../../config/layout'
import { NeonMaterial } from '../NeonMaterial'

interface Piece {
  x: number
  y: number
  w: number
  h: number
}

/** Memecah dinding menjadi blok solid di sekitar bukaan (jendela/pintu). */
function solidPieces(length: number, height: number, openings: Opening[]): Piece[] {
  const sorted = [...openings].sort((a, b) => a.start - b.start)
  const out: Piece[] = []
  let cursor = -length / 2
  const push = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 > 0.001 && y1 - y0 > 0.001) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 })
  }
  for (const o of sorted) {
    push(cursor, o.start, 0, height)
    push(o.start, o.end, 0, o.bottom)
    push(o.start, o.end, o.top, height)
    cursor = o.end
  }
  push(cursor, length / 2, 0, height)
  return out
}

/** Interval sepanjang dinding yang tidak terpotong pintu (untuk strip neon lantai). */
function baseSegments(length: number, openings: Opening[]) {
  const doors = openings.filter((o) => o.kind === 'door').sort((a, b) => a.start - b.start)
  const segs: [number, number][] = []
  let c = -length / 2
  for (const d of doors) {
    segs.push([c, d.start])
    c = d.end
  }
  segs.push([c, length / 2])
  return segs.filter(([a, b]) => b - a > 0.05)
}

const _v = new THREE.Vector3()

/**
 * Satu dinding lengkap: panel hitam, kusen putih, kaca jendela, strip neon.
 * Dinding yang menghadap kamera otomatis jadi transparan (mode dollhouse)
 * supaya isi kantor tetap terlihat dari sudut isometrik.
 */
export function Wall({ def }: { def: WallDef }) {
  const H = BUILDING.height
  const T = BUILDING.wallThickness
  const pieces = useMemo(() => solidPieces(def.length, H, def.openings), [def, H])
  const base = useMemo(() => baseSegments(def.length, def.openings), [def])

  const panelMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: COLORS.panel, roughness: 0.55, metalness: 0.35, transparent: true }),
    [],
  )
  const trimMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: COLORS.trim, roughness: 0.3, metalness: 0.6, transparent: true }),
    [],
  )
  const glassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: COLORS.glass,
        roughness: 0.05,
        metalness: 0.9,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )

  const outward = useMemo(() => new THREE.Vector3(...def.outward), [def])
  const center = useMemo(() => new THREE.Vector3(def.position[0], H / 2, def.position[2]), [def, H])
  const fade = useRef(1)

  useFrame(({ camera }, dt) => {
    // kamera berada di sisi luar dinding ini → pudarkan
    const outside = _v.copy(camera.position).sub(center).normalize().dot(outward) > 0.12
    const target = outside ? 0.14 : 1
    fade.current = THREE.MathUtils.damp(fade.current, target, 6, dt)
    const o = fade.current
    panelMat.opacity = o
    trimMat.opacity = o
    panelMat.depthWrite = trimMat.depthWrite = o > 0.95
    glassMat.opacity = 0.16 * Math.max(o, 0.35)
  })

  const windows = def.openings.filter((o) => o.kind === 'window')

  return (
    <group position={def.position} rotation={[0, def.rotationY, 0]}>
      {pieces.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, 0]} material={panelMat} castShadow receiveShadow>
          <boxGeometry args={[p.w, p.h, T]} />
        </mesh>
      ))}

      {windows.map((w, i) => {
        const ww = w.end - w.start
        const wh = w.top - w.bottom
        const cx = (w.start + w.end) / 2
        const cy = (w.bottom + w.top) / 2
        const mullions = Math.max(1, Math.round(ww / 1.6))
        return (
          <group key={i}>
            <mesh position={[cx, cy, 0]} material={glassMat}>
              <boxGeometry args={[ww, wh, 0.03]} />
            </mesh>
            {/* kusen putih */}
            <mesh position={[cx, w.bottom, 0]} material={trimMat}>
              <boxGeometry args={[ww, 0.06, T + 0.04]} />
            </mesh>
            <mesh position={[cx, w.top, 0]} material={trimMat}>
              <boxGeometry args={[ww, 0.06, T + 0.04]} />
            </mesh>
            {Array.from({ length: mullions + 1 }, (_, k) => (
              <mesh key={k} position={[w.start + (ww * k) / mullions, cy, 0]} material={trimMat}>
                <boxGeometry args={[0.06, wh, T + 0.02]} />
              </mesh>
            ))}
            {/* garis neon ambang jendela (sisi dalam) */}
            <mesh position={[cx, w.bottom + 0.04, T / 2 + 0.03]}>
              <boxGeometry args={[ww - 0.1, 0.02, 0.02]} />
              <NeonMaterial color={COLORS.cyan} intensity={2.2} />
            </mesh>
          </group>
        )
      })}

      {/* strip neon dasar & plafon di sisi dalam */}
      {base.map(([a, b], i) => (
        <mesh key={'b' + i} position={[(a + b) / 2, 0.06, T / 2 + 0.012]}>
          <boxGeometry args={[b - a, 0.03, 0.02]} />
          <NeonMaterial color={COLORS.electricBlue} intensity={2.5} />
        </mesh>
      ))}
      <mesh position={[0, H - 0.12, T / 2 + 0.012]}>
        <boxGeometry args={[def.length - 0.2, 0.03, 0.02]} />
        <NeonMaterial color={COLORS.neonPurple} intensity={2.5} />
      </mesh>
    </group>
  )
}
