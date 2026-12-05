import { useMemo } from 'react'
import * as THREE from 'three'
import { B, C, GEO, MAT, S } from './kit'

let keyTex: THREE.CanvasTexture | null = null
function keycapTexture() {
  if (keyTex) return keyTex
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 160
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#05060c'
  ctx.fillRect(0, 0, 512, 160)
  const rows = [14, 14, 13, 12, 8]
  rows.forEach((n, r) => {
    const kw = 512 / 15
    let x = r === 4 ? kw * 3.2 : r * 6 + 4
    for (let i = 0; i < n; i++) {
      const w = r === 4 && i === 3 ? kw * 4.5 : kw - 4
      ctx.fillStyle = '#161a2a'
      ctx.fillRect(x, 6 + r * 31, w, 26)
      ctx.fillStyle = r % 2 ? 'rgba(164,60,255,0.85)' : 'rgba(56,225,255,0.85)'
      ctx.fillRect(x + 4, 10 + r * 31, 6, 3)
      x += w + 4
    }
  })
  keyTex = new THREE.CanvasTexture(c)
  keyTex.colorSpace = THREE.SRGBColorSpace
  return keyTex
}

/** Keyboard mekanik low-profile dengan tuts bercahaya + underglow RGB. Asal = alas di permukaan meja. */
export function Keyboard() {
  const keyMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: keycapTexture(), emissiveMap: keycapTexture(), emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.5 }),
    [],
  )
  return (
    <group>
      <B p={[0, 0.002, 0]} s={[0.45, 0.003, 0.15]} m={MAT.rgbA} />
      <B p={[0, 0.012, 0]} s={[0.44, 0.018, 0.14]} m={MAT.carbon} shadow />
      <mesh position={[0, 0.0215, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.43, 0.13, 1]} material={keyMat}>
        <planeGeometry />
      </mesh>
    </group>
  )
}

/** Mouse gaming + mousepad dengan tepi neon. */
export function Mouse() {
  return (
    <group>
      <B p={[0, 0.002, 0]} s={[0.26, 0.004, 0.22]} m={MAT.carbon} />
      <B p={[0, 0.0045, 0.11]} s={[0.26, 0.002, 0.004]} m={MAT.rgbB} />
      <S p={[0.02, 0.016, 0]} s={[0.064, 0.03, 0.11]} m={MAT.carbon} />
      <B p={[0.02, 0.026, -0.03]} s={[0.004, 0.006, 0.02]} m={MAT.rgbA} />
    </group>
  )
}

/** Headset di atas dudukan (stand). Asal = alas stand di permukaan meja. */
export function HeadsetStand() {
  const band = useMemo(() => new THREE.TorusGeometry(0.085, 0.011, 8, 24, Math.PI), [])
  const POLE = 0.26
  return (
    <group>
      <C p={[0, 0.006, 0]} s={[0.11, 0.012, 0.11]} m={MAT.darkMetal} />
      <C p={[0, 0.012, 0]} s={[0.112, 0.003, 0.112]} m={MAT.rgbB} lowPoly />
      <B p={[0, POLE / 2, 0]} s={[0.018, POLE, 0.018]} m={MAT.metal} />
      {/* headband menggantung di atas tiang */}
      <mesh geometry={band} material={MAT.leatherBlack} position={[0, POLE - 0.07, 0]} />
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.087, POLE - 0.085, 0]}>
          <C s={[0.08, 0.035, 0.08]} r={[0, 0, Math.PI / 2]} m={MAT.carbon} />
          <mesh geometry={GEO.fan} material={MAT.rgbA} position={[sx * 0.019, 0, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.034} />
        </group>
      ))}
    </group>
  )
}
