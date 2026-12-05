import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { rumbleController, studio, toggleController } from '../../state/store'
import { B, C, MAT, S } from '../furniture/kit'
import { FloatingLabel } from '../FloatingLabel'
import { useSelectable } from '../interaction/useSelectable'

/**
 * Controller original NEO (bukan replika merek mana pun): badan pipih bersayap,
 * dua stik analog, D-pad, 4 tombol bulat, light bar warna pemain.
 * Ukuran nyata ±16 × 10 × 5 cm. Klik = sambung/putus + getar.
 */
export function Controller({ index, position, rotationY }: { index: 0 | 1; position: [number, number, number]; rotationY: number }) {
  const id = `controller-${index + 1}`
  const color = index === 0 ? COLORS.cyan : COLORS.magenta
  const { hovered, selected, handlers } = useSelectable(id, () => {
    toggleController(index)
    rumbleController(index)
  })
  const body = useRef<THREE.Group>(null)
  const bar = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const shell = index === 0 ? MAT.leatherWhite : MAT.carbon
  const lift = useRef(0)

  useFrame(({ clock }, dt) => {
    const s = studio.get()
    const on = s.controllers[index]
    const since = (performance.now() - s.rumble[index]) / 1000
    const shaking = since < 0.6
    lift.current = THREE.MathUtils.damp(lift.current, hovered || selected ? 1 : 0, 10, dt)
    if (body.current) {
      const t = clock.elapsedTime
      body.current.position.y = lift.current * 0.035 + (shaking ? Math.sin(t * 90) * 0.003 : 0)
      body.current.rotation.z = shaking ? Math.sin(t * 70) * 0.05 : 0
      body.current.rotation.x = -lift.current * 0.35
    }
    const pulse = on ? 0.8 + 0.2 * Math.sin(clock.elapsedTime * 3) : 0.15
    bar.color.set(on ? color : '#555a70').multiplyScalar(on ? 2.4 * pulse : 1)
  })

  return (
    <group position={position} rotation={[0, rotationY, 0]} {...handlers}>
      <group ref={body}>
        {/* badan & dua pegangan */}
        <B p={[0, 0.022, -0.005]} s={[0.12, 0.026, 0.07]} m={shell} />
        {[-1, 1].map((sx) => (
          <S key={sx} p={[sx * 0.058, 0.02, 0.022]} s={[0.05, 0.036, 0.085]} r={[0, sx * 0.35, 0]} m={shell} />
        ))}
        {/* panel atas gelap */}
        <B p={[0, 0.0355, -0.004]} s={[0.1, 0.002, 0.05]} m={index === 0 ? MAT.carbon : MAT.darkMetal} />
        {/* stik analog */}
        {[-0.028, 0.028].map((x, i) => (
          <group key={x} position={[x, 0.036, i ? 0.012 : -0.008]}>
            <C p={[0, 0.006, 0]} s={[0.012, 0.012, 0.012]} m={MAT.darkMetal} lowPoly />
            <C p={[0, 0.013, 0]} s={[0.022, 0.004, 0.022]} m={MAT.carbon} />
          </group>
        ))}
        {/* D-pad */}
        <B p={[-0.048, 0.037, 0.008]} s={[0.022, 0.004, 0.007]} m={MAT.darkMetal} />
        <B p={[-0.048, 0.037, 0.008]} s={[0.007, 0.004, 0.022]} m={MAT.darkMetal} />
        {/* 4 tombol aksi (warna orisinal: cyan, ungu, magenta, putih) */}
        {[
          [0.048, -0.003, MAT.neonCyan],
          [0.058, 0.007, MAT.neonPurple],
          [0.048, 0.017, MAT.neonMagenta],
          [0.038, 0.007, MAT.neonWhite],
        ].map(([x, z, m], i) => (
          <C key={i} p={[x as number, 0.037, z as number]} s={[0.007, 0.004, 0.007]} m={m as THREE.Material} lowPoly />
        ))}
        {/* light bar pemain */}
        <B p={[0, 0.036, -0.032]} s={[0.06, 0.004, 0.004]} m={bar} />
        <B p={[0, 0.022, -0.041]} s={[0.04, 0.008, 0.004]} m={bar} />
      </group>
      {/* area klik yang lebih besar (lebih mudah disentuh di iPhone) */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.2, 0.08, 0.14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <FloatingLabel text={`Controller P${index + 1}`} color={color} position={[0, 0.35, 0]} visible={hovered || selected} px={20} />
    </group>
  )
}
