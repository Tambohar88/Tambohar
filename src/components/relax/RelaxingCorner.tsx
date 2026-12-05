import { HitBox } from '../interaction/HitBox'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RELAX } from '../../config/lounge'
import { B, C, MAT } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { LIVE } from '../lounge/lights'
import { LoungeChair } from './LoungeChair'
import { Plant } from './Plant'
import { Bookshelf } from './Bookshelf'
import { CoffeeStation } from './CoffeeMachine'
import { RelaxLamps } from './Lamps'

const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent)

/** STEP 3-B: Relaxing Corner — menghadap jendela besar sisi kanan & depan (pemandangan kota). */
export function RelaxingCorner() {
  const pendant = useRef<THREE.PointLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (pendant.current) {
      pendant.current.color.copy(LIVE.warm)
      pendant.current.intensity = 7 * LIVE.warmK
    }
    if (lamp.current) {
      lamp.current.color.copy(LIVE.warm)
      lamp.current.intensity = 5 * LIVE.warmK
    }
  })
  const t = RELAX.table
  return (
    <group name="relaxing-corner">
      {/* karpet bulat rajut */}
      <mesh position={[RELAX.rug.x, 0.009, RELAX.rug.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[RELAX.rug.r, 64]} />
        <meshStandardMaterial color="#d8c7ae" roughness={1} />
      </mesh>
      <mesh position={[RELAX.rug.x, 0.0095, RELAX.rug.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[RELAX.rug.r - 0.12, RELAX.rug.r - 0.08, 64]} />
        <meshStandardMaterial color="#b08a6a" roughness={1} />
      </mesh>

      {RELAX.chairs.map((c, i) => (
        <group key={i} name={'relax-chair-' + (i + 1)} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]}>
          <MergeStatic>
            <LoungeChair pillow={i ? MAT.fabricPurple : MAT.fabricBlue} />
          </MergeStatic>
          <HitBox id={'chair-relax-' + (i + 1)} label="Kursi santai · info" color="#ffb36b" size={[0.8, 0.95, 0.85]} position={[0, 0.47, 0]} />
        </group>
      ))}

      {/* meja kopi bundar kayu + 2 cangkir + buku */}
      <group name="coffee-table">
        <MergeStatic>
          <C p={[t.x, t.h - 0.015, t.z]} s={[t.r * 2, 0.03, t.r * 2]} m={MAT.woodLight} />
          <C p={[t.x, (t.h - 0.03) / 2, t.z]} s={[0.06, t.h - 0.03, 0.06]} m={MAT.wood} />
          <C p={[t.x, 0.012, t.z]} s={[0.36, 0.024, 0.36]} m={MAT.wood} />
          <C p={[t.x - 0.1, t.h + 0.035, t.z - 0.08]} s={[0.075, 0.07, 0.075]} m={MAT.ceramic} />
          <C p={[t.x - 0.1, t.h + 0.066, t.z - 0.08]} s={[0.064, 0.004, 0.064]} m={MAT.coffee} />
          <C p={[t.x + 0.06, t.h + 0.035, t.z + 0.12]} s={[0.075, 0.07, 0.075]} m={MAT.ceramic} />
          <C p={[t.x + 0.06, t.h + 0.066, t.z + 0.12]} s={[0.064, 0.004, 0.064]} m={MAT.coffee} />
          <B p={[t.x + 0.1, t.h + 0.015, t.z - 0.1]} s={[0.15, 0.03, 0.21]} r={[0, 0.4, 0]} m={MAT.fabricBlue} />
        </MergeStatic>
      </group>

      <CoffeeStation />
      <Bookshelf />
      {RELAX.plants.map((p, i) => (
        <group key={i} name={'plant-' + (i + 1)} position={[p.x, 0, p.z]}>
          <MergeStatic>
            <Plant size={p.size} seed={i + 2} />
          </MergeStatic>
        </group>
      ))}
      <RelaxLamps />

      <pointLight ref={pendant} position={[RELAX.pendant.x, RELAX.pendant.y - 0.15, RELAX.pendant.z]} distance={5} decay={1.7} />
      {!isMobile && <pointLight ref={lamp} position={[RELAX.floorLamp.x + 0.6, 1.5, RELAX.floorLamp.z + 0.5]} distance={3.5} decay={1.8} />}
    </group>
  )
}
