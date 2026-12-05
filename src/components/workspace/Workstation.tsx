import { useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { DESK, type WorkstationDef } from '../../config/workstations'
import { isScreenOn, notify, setMonitor, studio, useStudio } from '../../state/store'
import { B, MAT } from '../furniture/kit'
import { Monitor } from '../furniture/Monitor'
import { GamingPC } from '../furniture/GamingPC'
import { HeadsetStand, Keyboard, Mouse } from '../furniture/Peripherals'
import { GamingChair } from '../furniture/Chairs'
import { FloatingLabel } from '../FloatingLabel'
import { MergeStatic } from '../furniture/MergeStatic'
import { HitBox } from '../interaction/HitBox'
import { touchJustHandled } from '../interaction/useSelectable'

/**
 * Satu workstation lengkap. Koordinat lokal: meja di titik asal,
 * pengguna duduk di +Z, monitor di sisi belakang meja (-Z).
 * Klik = pilih (panel info muncul), hover = sorotan + label.
 */
export function Workstation({ def, index }: { def: WorkstationDef; index: number }) {
  const hovered = useStudio((s) => s.hoveredItem === def.id)
  const selected = useStudio((s) => s.selected === def.id)
  const on = useStudio((s) => isScreenOn(s, def.id))
  const [pointer, setPointer] = useState(false)
  useCursor(pointer)
  const pad = useRef<THREE.MeshBasicMaterial>(null)
  const accent = def.accent === 'blue' ? MAT.neonBlue : MAT.neonPurple
  const accentColor = def.accent === 'blue' ? COLORS.electricBlue : COLORS.neonPurple
  const top = DESK.height
  const hw = DESK.width / 2
  const hd = DESK.depth / 2

  useFrame((_, dt) => {
    if (!pad.current) return
    const target = selected ? 0.32 : hovered ? 0.2 : 0
    pad.current.opacity = THREE.MathUtils.damp(pad.current.opacity, target, 8, dt)
  })

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setPointer(true)
    if (studio.get().hoveredItem !== def.id) studio.set({ hoveredItem: def.id })
  }
  const out = () => {
    setPointer(false)
    if (studio.get().hoveredItem === def.id) studio.set({ hoveredItem: null })
  }
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (touchJustHandled()) return
    studio.set({ selected: def.id })
  }

  return (
    <group name={def.id} position={def.position} rotation={[0, def.rotationY, 0]} onPointerOver={over} onPointerOut={out} onClick={click}>
      {/* sorotan lantai saat hover / dipilih */}
      <mesh position={[0, 0.011, 0.32]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[DESK.width + 0.15, 1.62]} />
        <meshBasicMaterial ref={pad} color={accentColor} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>

      <MergeStatic>
      {/* ===== MEJA ===== */}
      <B p={[0, top - 0.02, 0]} s={[DESK.width, 0.04, DESK.depth]} m={MAT.deskTop} shadow />
      <B p={[0, top - 0.045, hd - 0.01]} s={[DESK.width - 0.04, 0.012, 0.012]} m={MAT.rgbA} />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <B p={[sx * (hw - 0.03), (top - 0.04) / 2, 0]} s={[0.04, top - 0.04, DESK.depth - 0.04]} m={MAT.deskDark} shadow />
          <B p={[sx * (hw - 0.03 - sx * 0.022), (top - 0.04) / 2, 0.1]} s={[0.004, top - 0.12, 0.012]} m={accent} />
        </group>
      ))}
      {/* panel belakang & partisi kaca frosted antar-meja */}
      <B p={[0, 0.5, -hd + 0.03]} s={[DESK.width - 0.1, 0.36, 0.02]} m={MAT.deskDark} />
      <B p={[0, top + 0.24, -hd + 0.01]} s={[DESK.width, 0.48, 0.016]} m={MAT.frosted} />
      <B p={[0, top + 0.486, -hd + 0.01]} s={[DESK.width, 0.012, 0.02]} m={accent} />

      {/* ===== DI ATAS MEJA ===== */}
      <group position={[0, top, 0]}>
        <Monitor powerId={def.id} feed={def.feeds[0]} width={0.62} height={0.36} position={[-0.33, 0, -0.18]} rotationY={0.16} index={index * 2} />
        <Monitor powerId={def.id} feed={def.feeds[1]} width={0.62} height={0.36} position={[0.33, 0, -0.18]} rotationY={-0.16} index={index * 2 + 1} />
        <group position={[-0.04, 0, 0.13]}>
          <Keyboard />
        </group>
        <group position={[0.36, 0, 0.12]}>
          <Mouse />
        </group>
        <group position={[-0.68, 0, 0.12]}>
          <HeadsetStand />
        </group>
      </group>

      {/* ===== PC DI BAWAH MEJA (kanan) ===== */}
      <group name="pc" position={[0.5, 0, -0.04]}>
        <GamingPC powered={on} />
      </group>

      {/* ===== KURSI ===== */}
      <group name="chair" position={[(index % 2 ? -1 : 1) * 0.04, 0, DESK.chairOffset]} rotation={[0, (index % 3 - 1) * 0.12, 0]}>
        <GamingChair accent={accent} />
      </group>

      </MergeStatic>

      {/* STEP 5: klik monitor = ON/OFF, klik kursi = info kursi */}
      {[-1, 1].map((sx) => (
        <HitBox
          key={sx}
          id={`${def.id}-mon${sx < 0 ? 1 : 2}`}
          select={def.id}
          label={on ? 'Monitor · klik = OFF' : 'Monitor · klik = ON'}
          color={accentColor}
          size={[0.68, 0.44, 0.12]}
          position={[sx * 0.33, top + 0.34, -0.18]}
          rotation={[0, -sx * 0.16, 0]}
          onActivate={() => {
            const next = !studio.get().monitors[def.id]
            setMonitor(def.id, next)
            notify(`${def.name}: monitor ${next ? 'ON' : 'OFF'}${next && !studio.get().systemOnline ? ' (sistem offline)' : ''}`)
          }}
        />
      ))}
      <HitBox
        id={`chair-${def.id}`}
        label="Kursi gaming · info"
        color={accentColor}
        size={[0.64, 1.3, 0.66]}
        position={[(index % 2 ? -1 : 1) * 0.04, 0.65, DESK.chairOffset + 0.05]}
        rotation={[0, (index % 3 - 1) * 0.12, 0]}
      />

      <FloatingLabel text={def.name} color={accentColor} position={[0, 1.75, 0]} visible={hovered || selected} />
    </group>
  )
}
