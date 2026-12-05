import { useMemo } from 'react'
import * as THREE from 'three'
import { B, C, MAT, S } from '../furniture/kit'
import { seeded } from '../textures'

const potGeo = new THREE.CylinderGeometry(0.5, 0.36, 1, 28)

/** Tanaman hias berdaun lebar dalam pot keramik putih. `size` ≈ tinggi total (m). */
export function Plant({ size = 1, seed = 1 }: { size?: number; seed?: number }) {
  const leaves = useMemo(() => {
    const rnd = seeded(seed * 97)
    return Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2 + rnd() * 0.5
      const h = 0.35 + rnd() * 0.55
      const r = 0.05 + rnd() * 0.12
      return { a, h, r, tilt: 0.5 + rnd() * 0.6, len: 0.18 + rnd() * 0.1, dark: rnd() < 0.4 }
    })
  }, [seed])
  const pr = 0.2 * size
  const ph = 0.32 * size
  return (
    <group>
      <mesh geometry={potGeo} material={MAT.ceramic} position={[0, ph / 2, 0]} scale={[pr * 2, ph, pr * 2]} castShadow />
      <C p={[0, ph - 0.015, 0]} s={[pr * 1.85, 0.02, pr * 1.85]} m={MAT.soil} />
      <C p={[0, ph + 0.004, 0]} s={[pr * 2.04, 0.02, pr * 2.04]} m={MAT.woodLight} lowPoly />
      <group position={[0, ph, 0]} scale={size}>
        {leaves.map((l, i) => {
          const x = Math.cos(l.a) * l.r
          const z = Math.sin(l.a) * l.r
          return (
            <group key={i}>
              {/* batang */}
              <B p={[x / 2, l.h / 2, z / 2]} s={[0.008, l.h, 0.008]} r={[Math.atan2(z, l.h) * 0.9, 0, -Math.atan2(x, l.h) * 0.9]} m={MAT.leafDark} />
              {/* daun */}
              <group position={[x, l.h, z]} rotation={[0, -l.a, 0]}>
                <S p={[l.len / 2, 0, 0]} s={[l.len, 0.012, l.len * 0.6]} r={[0, 0, -l.tilt]} m={l.dark ? MAT.leafDark : MAT.leaf} />
              </group>
            </group>
          )
        })}
      </group>
    </group>
  )
}
