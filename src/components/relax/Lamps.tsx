import { useMemo } from 'react'
import * as THREE from 'three'
import { BUILDING } from '../../config/layout'
import { RELAX } from '../../config/lounge'
import { B, C, MAT, S } from '../furniture/kit'
import { FloatingLabel } from '../FloatingLabel'
import { useSelectable } from '../interaction/useSelectable'
import { LIGHT_MAT, cycleLight } from '../lounge/lights'

/** Lampu lantai lengkung + lampu gantung. Klik salah satu = ganti warna cahaya Relaxing Corner. */
export function RelaxLamps() {
  const { hovered, selected, handlers } = useSelectable('relax-light', cycleLight('relax'))
  const arc = useMemo(() => new THREE.TorusGeometry(0.55, 0.014, 8, 32, Math.PI * 0.62), [])
  const shade = useMemo(() => new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), [])
  const cone = useMemo(() => new THREE.CylinderGeometry(0.08, 0.2, 0.22, 28, 1, true), [])
  const f = RELAX.floorLamp
  const p = RELAX.pendant
  // lampu lantai: tiang naik 1,45 m lalu melengkung ke arah kursi (+X +Z)
  const dir = Math.atan2(RELAX.chairs[0].z - f.z, RELAX.chairs[0].x - f.x)
  return (
    <group name="relax-lamps" {...handlers}>
      <group position={[f.x, 0, f.z]} rotation={[0, -dir, 0]}>
        <C p={[0, 0.02, 0]} s={[0.34, 0.04, 0.34]} m={MAT.ceramic} />
        <C p={[0, 0.75, 0]} s={[0.025, 1.45, 0.025]} m={MAT.chrome} lowPoly />
        <mesh geometry={arc} material={MAT.chrome} position={[0.55, 1.47, 0]} rotation={[0, 0, Math.PI * 0.38]} />
        {/* kepala lampu di ujung busur (sudut 0,38π) */}
        <group position={[0.55 + 0.55 * Math.cos(Math.PI * 0.38), 1.47 + 0.55 * Math.sin(Math.PI * 0.38) - 0.02, 0]}>
          <mesh geometry={shade} material={LIGHT_MAT.warmShade} rotation={[Math.PI, 0, 0]} position={[0, 0, 0]} />
          <S p={[0, -0.04, 0]} s={[0.08, 0.08, 0.08]} m={LIGHT_MAT.warm} />
        </group>
      </group>
      {/* lampu gantung di atas meja kopi */}
      <group position={[p.x, 0, p.z]}>
        <B p={[0, (BUILDING.height + p.y) / 2 + 0.1, 0]} s={[0.006, BUILDING.height - p.y - 0.2, 0.006]} m={MAT.carbon} />
        <C p={[0, BUILDING.height - 0.02, 0]} s={[0.12, 0.03, 0.12]} m={MAT.carbon} />
        <mesh geometry={cone} material={LIGHT_MAT.warmShade} position={[0, p.y + 0.11, 0]} />
        <S p={[0, p.y + 0.04, 0]} s={[0.09, 0.09, 0.09]} m={LIGHT_MAT.warm} />
      </group>
      <FloatingLabel text="Lampu Santai · klik ganti warna" color="#ffb36b" position={[p.x, p.y + 0.55, p.z]} visible={hovered || selected} />
    </group>
  )
}
