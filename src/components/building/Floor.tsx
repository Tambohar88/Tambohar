import { useMemo } from 'react'
import * as THREE from 'three'
import { useFloorReflection } from '../effects/FloorReflection'
import { useStudio } from '../../state/store'

const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|Android/i.test(navigator.userAgent)
import { BUILDING, COLORS, HALF_D, HALF_W } from '../../config/layout'
import { makeFloorTexture } from '../textures'
import { NeonMaterial } from '../NeonMaterial'

/** Pelat lantai 18 × 12 m (permukaan atas tepat di y = 0). */
export function Floor() {
  const tex = useMemo(() => {
    const t = makeFloorTexture()
    t.repeat.set(BUILDING.width, BUILDING.depth)
    return t
  }, [])
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, color: '#ffffff', roughness: 0.22, metalness: 0.55 }), [tex])
  // STEP 5/6: pantulan lantai mengikuti tingkat grafis (low = mati) & pengaturan pengguna
  const gfx = useStudio((s) => s.gfx)
  const on = useStudio((s) => s.reflections) && gfx !== 'low'
  useFloorReflection(
    floorMat,
    gfx === 'high' ? { scale: 0.5, every: 1, strength: 0.5, enabled: on } : { scale: isMobile ? 0.3 : 0.35, every: isMobile ? 3 : 2, strength: 0.45, enabled: on },
  )
  const W = BUILDING.width + BUILDING.wallThickness
  const D = BUILDING.depth + BUILDING.wallThickness
  return (
    <>
    <group name="floor">
      <mesh position={[0, -BUILDING.floorThickness / 2, 0]} receiveShadow>
        <boxGeometry args={[W, BUILDING.floorThickness, D]} />
        <meshStandardMaterial color="#11131f" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow material={floorMat}>
        <planeGeometry args={[BUILDING.width, BUILDING.depth]} />
      </mesh>
      {/* list neon di tepi luar pelat lantai */}
      {[
        { p: [0, -0.1, HALF_D + 0.12], s: [W + 0.04, 0.04, 0.04] },
        { p: [0, -0.1, -HALF_D - 0.12], s: [W + 0.04, 0.04, 0.04] },
        { p: [HALF_W + 0.12, -0.1, 0], s: [0.04, 0.04, D + 0.04] },
        { p: [-HALF_W - 0.12, -0.1, 0], s: [0.04, 0.04, D + 0.04] },
      ].map((e, i) => (
        <mesh key={i} position={e.p as [number, number, number]}>
          <boxGeometry args={e.s as [number, number, number]} />
          <NeonMaterial color={COLORS.cyan} intensity={2} />
        </mesh>
      ))}
    </group>
    </>
  )
}
