import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GEO, B, C, MAT } from './kit'

/**
 * PC casing kaca (tempered glass) dengan komponen RGB terlihat:
 * motherboard, GPU, pendingin CPU, RAM, 3 kipas depan + 1 kipas belakang, PSU shroud.
 * Titik asal = tengah alas casing di lantai, sisi depan menghadap +Z.
 */
export function GamingPC({ powered = true }: { powered?: boolean }) {
  const W = 0.22
  const H = 0.46
  const D = 0.44
  const fans = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (powered && fans.current) fans.current.children.forEach((f) => (f.rotation.z += dt * 9))
  })
  const fanZ = D / 2 - 0.035
  return (
    <group>
      {/* kaki */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => <B key={`${sx}${sz}`} p={[sx * (W / 2 - 0.02), 0.006, sz * (D / 2 - 0.03)]} s={[0.03, 0.012, 0.03]} m={MAT.darkMetal} />),
      )}
      {/* rangka: alas, atas, tiang */}
      <B p={[0, 0.02, 0]} s={[W, 0.016, D]} m={MAT.carbon} shadow />
      <B p={[0, H - 0.008, 0]} s={[W, 0.016, D]} m={MAT.carbon} shadow />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <B key={'p' + sx + sz} p={[sx * (W / 2 - 0.006), H / 2, sz * (D / 2 - 0.006)]} s={[0.012, H - 0.02, 0.012]} m={MAT.darkMetal} />
        )),
      )}
      {/* panel kaca (sisi kanan, kiri, depan) */}
      <B p={[W / 2 - 0.003, H / 2, 0]} s={[0.004, H - 0.03, D - 0.02]} m={MAT.glass} />
      <B p={[-W / 2 + 0.003, H / 2, 0]} s={[0.004, H - 0.03, D - 0.02]} m={MAT.glass} />
      <B p={[0, H / 2, D / 2 - 0.003]} s={[W - 0.02, H - 0.03, 0.004]} m={MAT.glass} />
      {/* panel belakang solid */}
      <B p={[0, H / 2, -D / 2 + 0.004]} s={[W - 0.02, H - 0.03, 0.006]} m={MAT.carbon} />

      {/* motherboard menempel sisi kiri */}
      <B p={[-W / 2 + 0.02, H / 2 + 0.04, -0.02]} s={[0.008, 0.3, 0.3]} m={MAT.pcb} />
      {/* pendingin CPU: ring RGB */}
      <C p={[-W / 2 + 0.05, H / 2 + 0.11, -0.04]} s={[0.07, 0.04, 0.07]} r={[0, 0, Math.PI / 2]} m={MAT.darkMetal} />
      <mesh geometry={GEO.fan} material={MAT.rgbB} position={[-W / 2 + 0.072, H / 2 + 0.11, -0.04]} rotation={[0, Math.PI / 2, 0]} scale={0.064} />
      {/* RAM 2 keping dengan bilah RGB */}
      {[0.04, 0.056].map((z) => (
        <group key={z}>
          <B p={[-W / 2 + 0.04, H / 2 + 0.1, z]} s={[0.035, 0.1, 0.008]} m={MAT.darkMetal} />
          <B p={[-W / 2 + 0.058, H / 2 + 0.1, z]} s={[0.004, 0.1, 0.008]} m={MAT.rgbA} />
        </group>
      ))}
      {/* GPU horizontal dengan strip RGB */}
      <B p={[-0.0, 0.2, -0.02]} s={[0.1, 0.05, 0.3]} m={MAT.darkMetal} shadow />
      <B p={[0.051, 0.2, -0.02]} s={[0.003, 0.012, 0.28]} m={MAT.rgbA} />
      {/* PSU shroud */}
      <B p={[0, 0.07, 0]} s={[W - 0.02, 0.08, D - 0.02]} m={MAT.carbon} />
      <B p={[W / 2 - 0.012, 0.11, 0]} s={[0.003, 0.004, D - 0.04]} m={MAT.rgbB} />

      {/* kipas depan & belakang */}
      <group ref={fans} userData={{ dynamic: true }}>
        {[0.17, 0.28, 0.39].map((y) => (
          <mesh key={y} geometry={GEO.fan} material={MAT.rgbA} position={[0, y, fanZ]} scale={0.1} />
        ))}
        <mesh geometry={GEO.fan} material={MAT.rgbB} position={[0, H / 2 + 0.11, -D / 2 + 0.03]} scale={0.09} />
      </group>
      {[0.17, 0.28, 0.39].map((y) => (
        <C key={'hub' + y} p={[0, y, fanZ]} s={[0.03, 0.01, 0.03]} r={[Math.PI / 2, 0, 0]} m={MAT.carbon} lowPoly />
      ))}
      {/* tombol power */}
      <group userData={{ dynamic: true }}>
        <C p={[0.06, H - 0.004, D / 2 - 0.04]} s={[0.014, 0.004, 0.014]} m={powered ? MAT.neonCyan : MAT.darkMetal} lowPoly />
      </group>
    </group>
  )
}
