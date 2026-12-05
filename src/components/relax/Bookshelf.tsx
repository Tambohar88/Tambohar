import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RELAX } from '../../config/lounge'
import { B, GEO, MAT, S } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { seeded } from '../textures'
import { LIGHT_MAT } from '../lounge/lights'
import { Plant } from './Plant'

const BOOK_COLORS = ['#e9dfcf', '#2f5bd9', '#7a3ad9', '#c9563c', '#1d2033', '#d9a441', '#3c8a6a', '#f2f2f2', '#9a6bff']

/** Rak buku kayu 5 tingkat (1,2 × 0,34 × 2,1 m) dengan buku instanced & lampu hangat di bawah tiap rak. */
export function Bookshelf() {
  const b = RELAX.bookshelf
  const shelves = [0.06, 0.48, 0.9, 1.32, 1.74]
  const books = useRef<THREE.InstancedMesh>(null)
  const list = useMemo(() => {
    const rnd = seeded(77)
    const out: { x: number; y: number; w: number; h: number; d: number; tilt: number; c: string }[] = []
    shelves.slice(0, 4).forEach((y, row) => {
      let x = b.x - b.width / 2 + 0.05
      const end = b.x + b.width / 2 - (row === 1 ? 0.45 : 0.06)
      while (x < end) {
        const w = 0.025 + rnd() * 0.03
        const h = 0.24 + rnd() * 0.12
        const lean = rnd() < 0.06 && x + 0.2 < end
        out.push({ x: x + w / 2, y: y + 0.03 + h / 2, w, h, d: 0.18 + rnd() * 0.06, tilt: lean ? 0.25 : 0, c: BOOK_COLORS[Math.floor(rnd() * BOOK_COLORS.length)] })
        x += w + (lean ? 0.08 : 0.003)
        if (rnd() < 0.05) x += 0.12
      }
    })
    return out
  }, [b])

  useLayoutEffect(() => {
    const m = books.current
    if (!m) return
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    list.forEach((k, i) => {
      d.position.set(k.x, k.y, b.z + 0.03)
      d.rotation.set(0, 0, k.tilt)
      d.scale.set(k.w, k.h, k.d)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, c.set(k.c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [list, b.z])

  return (
    <group name="bookshelf">
      <MergeStatic>
        {/* rangka */}
        {[-1, 1].map((s) => (
          <B key={s} p={[b.x + s * (b.width / 2 - 0.015), b.height / 2, b.z]} s={[0.03, b.height, b.depth]} m={MAT.woodLight} shadow />
        ))}
        <B p={[b.x, b.height / 2, b.z + b.depth / 2 - 0.008]} s={[b.width, b.height, 0.016]} m={MAT.wood} />
        {[...shelves, b.height - 0.015].map((y) => (
          <B key={y} p={[b.x, y + 0.015, b.z]} s={[b.width - 0.03, 0.03, b.depth]} m={MAT.woodLight} shadow />
        ))}
        {/* dekorasi: bola keramik, buku tidur, tanaman kecil */}
        <S p={[b.x + 0.38, shelves[1] + 0.11, b.z]} s={[0.16, 0.16, 0.16]} m={MAT.ceramic} />
        <B p={[b.x + 0.4, shelves[4] + 0.05, b.z]} s={[0.28, 0.04, 0.2]} m={MAT.fabricBlue} />
        <B p={[b.x + 0.4, shelves[4] + 0.09, b.z]} s={[0.24, 0.04, 0.18]} m={MAT.fabricCream} />
        <group position={[b.x - 0.3, b.height, b.z]}>
          <Plant size={0.55} seed={9} />
        </group>
      </MergeStatic>
      <instancedMesh ref={books} args={[GEO.box, undefined, list.length]} castShadow>
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      {/* LED hangat di bawah tiap rak */}
      {shelves.slice(1).map((y) => (
        <B key={'l' + y} p={[b.x, y - 0.003, b.z - b.depth / 2 + 0.02]} s={[b.width - 0.08, 0.004, 0.01]} m={LIGHT_MAT.warm} />
      ))}
    </group>
  )
}
