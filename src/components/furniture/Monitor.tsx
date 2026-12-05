import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { FeedId } from '../../config/workstations'
import { isScreenOn, studio } from '../../state/store'
import { B, C, MAT } from './kit'
import { getFeed } from './screens'

interface Props {
  /** id daya (workstation id atau 'control') */
  powerId: string
  feed: FeedId
  width: number
  height: number
  /** tinggi tepi bawah layar dari permukaan meja */
  lift?: number
  position?: [number, number, number]
  rotationY?: number
  /** urutan monitor, dipakai untuk efek nyala bergiliran */
  index?: number
  curved?: boolean
}

/**
 * Monitor 3D: bezel, panel layar menyala (feed animasi), housing belakang + strip RGB,
 * leher & kaki dudukan. Animasi hidup/mati halus dengan kedip "boot".
 */
export function Monitor({ powerId, feed, width, height, lift = 0.16, position, rotationY = 0, index = 0, curved }: Props) {
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: getFeed(feed), toneMapped: false, color: '#000' }),
    [feed],
  )
  const curvedBezel = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#05060b', roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide }),
    [],
  )
  if (curved) mat.side = THREE.DoubleSide
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false, transparent: true, opacity: 0.9 }), [])
  const power = useRef(0)
  const boot = useRef(0)
  const wasOn = useRef(false)

  const screenGeo = useMemo(() => {
    if (!curved) return null
    // panel lengkung (radius 2,4 m) untuk monitor ultrawide di control desk
    const R = 2.4
    const theta = width / R
    const g = new THREE.CylinderGeometry(R, R, height, 24, 1, true, Math.PI - theta / 2, theta)
    g.translate(0, 0, R)
    return g
  }, [curved, width, height])

  useFrame((_, dt) => {
    const on = isScreenOn(studio.get(), powerId)
    if (on && !wasOn.current) boot.current = 1
    wasOn.current = on
    // jeda kecil per monitor agar menyala bergiliran
    power.current = THREE.MathUtils.damp(power.current, on ? 1 : 0, on ? 4 - (index % 3) * 0.6 : 7, dt)
    boot.current = Math.max(0, boot.current - dt * 1.6)
    const flicker = boot.current > 0 ? 0.6 + 0.4 * Math.sin(boot.current * 60) : 1
    const hot = studio.get().hoveredItem === powerId ? 1.25 : 1
    const k = power.current * flicker * hot
    mat.color.setScalar(k * 1.05)
    glow.color.setRGB(0.12 * k, 0.45 * k, 1.1 * k)
  })

  const bottom = lift
  const cy = bottom + height / 2
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* kaki & leher dudukan */}
      <B p={[0, 0.006, -0.04]} s={[Math.min(0.28, width * 0.35), 0.012, 0.18]} m={MAT.darkMetal} />
      <B p={[0, (bottom + 0.05) / 2 + 0.01, -0.08]} s={[0.05, bottom + 0.05, 0.03]} m={MAT.metal} />
      {/* housing belakang */}
      <B p={[0, cy, -0.05]} s={[width * 0.55, height * 0.6, 0.05]} m={MAT.carbon} shadow />
      <B p={[0, cy, -0.078]} s={[width * 0.4, 0.012, 0.006]} m={MAT.rgbA} />
      {curved && screenGeo ? (
        <>
          {/* skala X negatif: membalik UV agar konten tidak tercermin */}
          <mesh geometry={screenGeo} position={[0, cy, 0.004]} scale={[-1, 1, 1]} material={mat} />
          <mesh geometry={screenGeo} position={[0, cy, -0.012]} scale={[-1.02, 1.05, 1]} material={curvedBezel} />
        </>
      ) : (
        <>
          {/* bezel tipis */}
          <B p={[0, cy, -0.01]} s={[width + 0.02, height + 0.02, 0.022]} m={MAT.bezel} shadow />
          {/* panel layar */}
          <mesh position={[0, cy, 0.0015]} scale={[width, height, 1]} material={mat}>
            <planeGeometry />
          </mesh>
        </>
      )}
      {/* lampu bawah bezel (ambilight) */}
      <B p={[0, bottom - 0.004, 0.0]} s={[width * 0.9, 0.004, 0.004]} m={glow} />
      {/* LED daya */}
      <C p={[width / 2 - 0.03, bottom - 0.003, 0.002]} s={[0.006, 0.004, 0.006]} r={[Math.PI / 2, 0, 0]} m={MAT.neonCyan} lowPoly />
    </group>
  )
}
