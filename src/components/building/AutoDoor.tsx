import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { BUILDING, COLORS, DOOR, HALF_D } from '../../config/layout'
import { notify, studio, useStudio } from '../../state/store'
import { NeonMaterial } from '../NeonMaterial'
import { makeSignTexture } from '../textures'

/**
 * Pintu geser otomatis kaca ganda di dinding depan.
 * Mode otomatis: terbuka saat kursor/jari mendekat ke area sensor, menutup lagi setelah 1,5 detik.
 * Klik/tap pintu atau tombol HUD untuk membuka/menutup manual.
 */
export function AutoDoor() {
  const open = useStudio((s) => s.doorOpen)
  const [hover, setHover] = useState(false)
  useCursor(hover)
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  const status = useRef<THREE.MeshStandardMaterial>(null)
  const progress = useRef(0)
  const closeTimer = useRef<number | undefined>(undefined)
  const sign = useMemo(() => makeSignTexture('NEO AI STUDIO'), [])

  const panelW = DOOR.width / 2
  const H = DOOR.height
  const z = HALF_D

  useFrame((_, dt) => {
    progress.current = THREE.MathUtils.damp(progress.current, open ? 1 : 0, 5, dt)
    const off = progress.current * (panelW - 0.05)
    if (left.current) left.current.position.x = -panelW / 2 - off
    if (right.current) right.current.position.x = panelW / 2 + off
    if (status.current) status.current.emissive.set(open ? '#29ff9a' : COLORS.magenta)
  })

  // STEP 5: klik pintu ATAU area ambang pintu = buka/tutup manual (mode otomatis dimatikan)
  const toggleDoor = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    // dalam mode otomatis pintu mungkin sudah terbuka karena sensor → klik pertama mengunci terbuka
    const st = studio.get()
    const next = st.doorAuto ? true : !st.doorOpen
    window.clearTimeout(closeTimer.current)
    studio.set({ doorOpen: next, doorAuto: false })
    notify(next ? 'Pintu dibuka' : 'Pintu ditutup')
  }

  const sensorEnter = () => {
    if (!studio.get().doorAuto) return
    window.clearTimeout(closeTimer.current)
    studio.set({ doorOpen: true })
  }
  const sensorLeave = () => {
    if (!studio.get().doorAuto) return
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => studio.set({ doorOpen: false }), 1500)
  }

  const Panel = () => (
    <>
      <mesh position={[0, H / 2, 0]}>
        <boxGeometry args={[panelW - 0.02, H - 0.04, 0.04]} />
        <meshStandardMaterial color={COLORS.glass} transparent opacity={0.28} metalness={0.9} roughness={0.05} />
      </mesh>
      {/* bingkai putih */}
      {[
        [0, H - 0.04, panelW, 0.06],
        [0, 0.04, panelW, 0.06],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0]}>
          <boxGeometry args={[w, h, 0.06]} />
          <meshStandardMaterial color={COLORS.trim} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, H / 2, 0.035]}>
        <boxGeometry args={[0.03, H * 0.6, 0.01]} />
        <NeonMaterial color={COLORS.cyan} intensity={2} />
      </mesh>
    </>
  )

  return (
    <group position={[DOOR.center, 0, z]}>
      {/* daun pintu (sedikit di luar dinding agar bisa bergeser) */}
      <group position={[0, 0, BUILDING.wallThickness / 2 + 0.04]}>
        <group
          name="door"
          onClick={toggleDoor}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
          }}
          onPointerOut={() => setHover(false)}
        >
          <group ref={left}>
            <Panel />
          </group>
          <group ref={right}>
            <Panel />
          </group>
        </group>
      </group>

      {/* kusen pintu bercahaya */}
      <mesh position={[0, H + 0.04, 0]}>
        <boxGeometry args={[DOOR.width + 0.12, 0.08, BUILDING.wallThickness + 0.1]} />
        <NeonMaterial color={COLORS.cyan} intensity={2.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (DOOR.width / 2 + 0.04), H / 2, 0]}>
          <boxGeometry args={[0.08, H, BUILDING.wallThickness + 0.1]} />
          <NeonMaterial color={COLORS.electricBlue} intensity={2} />
        </mesh>
      ))}

      {/* papan nama di atas pintu (sisi luar) */}
      <mesh position={[0, H + 0.5, BUILDING.wallThickness / 2 + 0.02]}>
        <planeGeometry args={[3.2, 0.5]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>

      {/* lampu status sensor */}
      <mesh position={[DOOR.width / 2 + 0.3, H - 0.3, BUILDING.wallThickness / 2 + 0.02]}>
        <circleGeometry args={[0.06, 16]} />
        <meshStandardMaterial ref={status} color="#111" emissive={COLORS.magenta} emissiveIntensity={3} toneMapped={false} />
      </mesh>

      {/* garis sensor di lantai (dalam & luar) */}
      {[-1.1, 1.1].map((dz) => (
        <mesh key={dz} position={[0, 0.006, dz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[DOOR.width, 0.05]} />
          <NeonMaterial color={COLORS.cyan} intensity={1.6} opacity={0.8} />
        </mesh>
      ))}

      {/* area sensor tak terlihat */}
      <mesh
        name="door-sensor"
        position={[0, H / 2, 0]}
        onPointerOver={() => {
          sensorEnter()
          setHover(true)
        }}
        onPointerOut={() => {
          sensorLeave()
          setHover(false)
        }}
        onClick={toggleDoor}
      >
        <boxGeometry args={[DOOR.width + 1.6, H, 3]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
