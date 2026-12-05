import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LOUNGE } from '../../config/lounge'
import { B, C, MAT } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { Sofa } from './Sofa'
import { MediaWall } from './MediaWall'
import { GameRack } from './GameRack'
import { Controller } from './Controller'
import { LIGHT_MAT, LIVE } from './lights'

function rugTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 444
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#121528'
  ctx.fillRect(0, 0, 512, 444)
  // pola heksagon halus
  ctx.strokeStyle = 'rgba(120,140,255,0.18)'
  ctx.lineWidth = 2
  const r = 22
  for (let y = 0; y < 470; y += r * 1.5)
    for (let x = 0; x < 540; x += r * Math.sqrt(3)) {
      const ox = (Math.round(y / (r * 1.5)) % 2) * ((r * Math.sqrt(3)) / 2)
      ctx.beginPath()
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6
        ctx.lineTo(x + ox + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.stroke()
    }
  ctx.strokeStyle = '#a43cff'
  ctx.lineWidth = 10
  ctx.strokeRect(14, 14, 484, 416)
  ctx.strokeStyle = '#38e1ff'
  ctx.lineWidth = 3
  ctx.strokeRect(30, 30, 452, 384)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Meja tengah rendah (kaca + rangka putih) tempat dua controller. */
function GameTable() {
  const t = LOUNGE.table
  return (
    <group name="game-table">
      <MergeStatic>
        <B p={[t.x, t.h - 0.012, t.z]} s={[t.w, 0.024, t.d]} m={MAT.glass} />
        <B p={[t.x, t.h - 0.03, t.z]} s={[t.w - 0.04, 0.02, t.d - 0.04]} m={MAT.carbon} />
        {[-1, 1].map((sx) => (
          <B key={sx} p={[t.x + sx * (t.w / 2 - 0.03), (t.h - 0.04) / 2, t.z]} s={[0.04, t.h - 0.04, t.d - 0.04]} m={MAT.leatherWhite} />
        ))}
        <B p={[t.x, 0.06, t.z]} s={[t.w - 0.1, 0.02, t.d - 0.1]} m={MAT.carbon} />
        {/* gelas minuman & snack */}
        <C p={[t.x + 0.3, t.h + 0.05, t.z + 0.15]} s={[0.07, 0.1, 0.07]} m={MAT.glass} />
        <C p={[t.x + 0.3, t.h + 0.035, t.z + 0.15]} s={[0.06, 0.06, 0.06]} m={MAT.fabricBlue} />
      </MergeStatic>
      <B p={[t.x, t.h - 0.043, t.z]} s={[t.w - 0.08, 0.004, t.d - 0.08]} m={LIGHT_MAT.loungeB} />
    </group>
  )
}

/** STEP 3-A: Gaming Lounge lengkap. */
export function GamingLounge() {
  const rugTex = useMemo(rugTexture, [])
  const tvLight = useRef<THREE.PointLight>(null)
  const floorLight = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (tvLight.current) {
      tvLight.current.color.copy(LIVE.loungeA)
      tvLight.current.intensity = 5 * LIVE.loungeK
    }
    if (floorLight.current) {
      floorLight.current.color.copy(LIVE.loungeB)
      floorLight.current.intensity = 3.5 * LIVE.loungeK
    }
  })
  const t = LOUNGE.table
  return (
    <group name="gaming-lounge">
      {/* karpet */}
      <mesh position={[LOUNGE.rug.x, 0.009, LOUNGE.rug.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[LOUNGE.rug.w, LOUNGE.rug.d]} />
        <meshStandardMaterial map={rugTex} roughness={0.95} />
      </mesh>
      <MediaWall />
      <Sofa />
      <GameTable />
      <Controller index={0} position={[t.x - 0.18, t.h, t.z + 0.02]} rotationY={Math.PI / 2 - 0.15} />
      <Controller index={1} position={[t.x + 0.12, t.h, t.z - 0.1]} rotationY={Math.PI / 2 + 0.2} />
      <GameRack />
      <pointLight ref={tvLight} position={[-7.7, 1.5, 3.75]} distance={5.5} decay={1.8} />
      <pointLight ref={floorLight} position={[-6.3, 0.35, 3.9]} distance={4} decay={1.8} />
    </group>
  )
}
