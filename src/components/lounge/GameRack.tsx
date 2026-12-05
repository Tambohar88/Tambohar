import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { LOUNGE } from '../../config/lounge'
import { B, C, GEO, MAT, S } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { seeded } from '../textures'
import { LIGHT_MAT } from './lights'

const CASE_COLORS = ['#1f8bff', '#a43cff', '#ff3cf0', '#38e1ff', '#e9edf7', '#ffb03c', '#29ff9a', '#14162a']

/**
 * Rak koleksi game rendah (di bawah jendela depan): 2 baris × 4 kubikel,
 * berisi deretan kotak game (instanced), figur koleksi, trofi, dan konsol retro original.
 */
export function GameRack() {
  const r = LOUNGE.rack
  const x0 = r.x - r.width / 2
  const cols = 4
  const cw = r.width / cols
  const rowsY = [0.06, 0.46]
  const cases = useRef<THREE.InstancedMesh>(null)

  const items = useMemo(() => {
    const rnd = seeded(404)
    const list: { x: number; y: number; w: number; h: number; color: string }[] = []
    // kubikel berisi game: (kolom, baris)
    const filled: [number, number][] = [
      [0, 0],
      [1, 1],
      [2, 0],
      [3, 0],
      [3, 1],
    ]
    for (const [c, row] of filled) {
      const n = 9 + Math.floor(rnd() * 4)
      const start = x0 + c * cw + 0.04
      for (let i = 0; i < n; i++) {
        const w = 0.014
        const h = 0.17 + (rnd() < 0.3 ? 0.02 : 0)
        list.push({ x: start + i * (w + 0.002) + w / 2, y: rowsY[row] + 0.02 + h / 2, w, h, color: CASE_COLORS[Math.floor(rnd() * CASE_COLORS.length)] })
      }
    }
    return list
  }, [x0, cw])

  useLayoutEffect(() => {
    const m = cases.current
    if (!m) return
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      d.position.set(it.x, it.y, r.z + 0.02)
      d.scale.set(it.w, it.h, 0.135)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, c.set(it.color))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [items, r.z])

  return (
    <group name="game-rack">
      <MergeStatic>
        {/* badan rak putih */}
        <B p={[r.x, r.height - 0.015, r.z]} s={[r.width, 0.03, r.depth]} m={MAT.deskTop} shadow />
        <B p={[r.x, 0.03, r.z]} s={[r.width, 0.06, r.depth]} m={MAT.deskDark} />
        <B p={[r.x, rowsY[1] - 0.015, r.z]} s={[r.width - 0.04, 0.03, r.depth - 0.02]} m={MAT.deskTop} />
        <B p={[r.x, r.height / 2, r.z + r.depth / 2 - 0.01]} s={[r.width, r.height, 0.02]} m={MAT.deskDark} />
        {Array.from({ length: cols + 1 }, (_, i) => (
          <B key={i} p={[x0 + i * cw, r.height / 2, r.z]} s={[0.03, r.height - 0.02, r.depth]} m={MAT.deskTop} />
        ))}
        {/* figur koleksi (robot mini original) di kubikel (1,0) */}
        {[0, 1, 2].map((k) => {
          const x = x0 + cw + 0.1 + k * 0.13
          const y = rowsY[0]
          const m = k === 1 ? MAT.fabricPurple : MAT.fabricBlue
          return (
            <group key={k}>
              <C p={[x, y + 0.012, r.z]} s={[0.07, 0.024, 0.07]} m={MAT.carbon} />
              <B p={[x, y + 0.08, r.z]} s={[0.05, 0.09, 0.035]} m={m} />
              <S p={[x, y + 0.155, r.z]} s={[0.055, 0.055, 0.055]} m={MAT.leatherWhite} />
              <B p={[x, y + 0.158, r.z - 0.026]} s={[0.035, 0.012, 0.004]} m={MAT.neonCyan} />
            </group>
          )
        })}
        {/* trofi di kubikel (2,1) */}
        <C p={[x0 + 2.5 * cw, rowsY[1] + 0.03, r.z]} s={[0.1, 0.06, 0.1]} m={MAT.carbon} />
        <C p={[x0 + 2.5 * cw, rowsY[1] + 0.11, r.z]} s={[0.025, 0.1, 0.025]} m={MAT.chrome} />
        <mesh geometry={GEO.cyl} material={MAT.chrome} position={[x0 + 2.5 * cw, rowsY[1] + 0.21, r.z]} scale={[0.11, 0.1, 0.11]} />
        {/* konsol retro original di kubikel (0,1) */}
        <B p={[x0 + 0.5 * cw, rowsY[1] + 0.04, r.z]} s={[0.3, 0.07, 0.2]} m={MAT.leatherWhite} />
        <B p={[x0 + 0.5 * cw, rowsY[1] + 0.077, r.z - 0.03]} s={[0.18, 0.006, 0.08]} m={MAT.carbon} />
      </MergeStatic>
      <instancedMesh ref={cases} args={[GEO.box, undefined, items.length]}>
        <meshStandardMaterial roughness={0.45} metalness={0.1} />
      </instancedMesh>
      {/* strip RGB di bawah tiap rak */}
      <B p={[r.x, rowsY[1] - 0.034, r.z - r.depth / 2 + 0.01]} s={[r.width - 0.06, 0.006, 0.006]} m={LIGHT_MAT.loungeA} />
      <B p={[r.x, r.height - 0.034, r.z - r.depth / 2 + 0.01]} s={[r.width - 0.06, 0.006, 0.006]} m={LIGHT_MAT.loungeB} />
    </group>
  )
}
