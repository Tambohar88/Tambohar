import { useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { CONTROL_DESK as CD } from '../../config/workstations'
import { notify, setMonitor, studio, useStudio } from '../../state/store'
import { B, C, MAT } from '../furniture/kit'
import { Monitor } from '../furniture/Monitor'
import { HeadsetStand, Keyboard, Mouse } from '../furniture/Peripherals'
import { ExecutiveChair } from '../furniture/Chairs'
import { FloatingLabel } from '../FloatingLabel'
import { Hologram } from './Hologram'
import { HitBox } from '../interaction/HitBox'
import { MergeStatic } from '../furniture/MergeStatic'
import { touchJustHandled } from '../interaction/useSelectable'

const DEG = Math.PI / 180

/** Sektor cincin (annulus) di bidang lantai, diekstrusi ke atas setinggi `h`. */
function arcGeometry(r0: number, r1: number, a0: number, a1: number, h: number) {
  const s = new THREE.Shape()
  s.absarc(0, 0, r1, a0, a1, false)
  s.absarc(0, 0, r0, a1, a0, true)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 })
  // bentuk di bidang XY → putar agar Y bentuk = -Z dunia, ekstrusi = +Y dunia
  g.rotateX(-Math.PI / 2)
  return g
}

/** Posisi pada busur (sudut derajat, radius) relatif ke pusat lengkung. */
const polar = (deg: number, r: number): [number, number] => [Math.cos(deg * DEG) * r, -Math.sin(deg * DEG) * r]

/**
 * STEP 2-B: Main AI Control Desk – meja lengkung besar menghadap jendela panorama,
 * 3 monitor ultrawide melengkung, kursi eksekutif, hologram sistem & indikator SYSTEM ONLINE.
 */
export function ControlDesk() {
  const hovered = useStudio((s) => s.hoveredItem === 'control')
  const selected = useStudio((s) => s.selected === 'control')
  const online = useStudio((s) => s.systemOnline)
  const [pointer, setPointer] = useState(false)
  useCursor(pointer)
  const a0 = CD.arcStart * DEG
  const a1 = CD.arcEnd * DEG
  const H = CD.height

  const geos = useMemo(
    () => ({
      top: arcGeometry(CD.innerRadius, CD.outerRadius, a0, a1, 0.05),
      body: arcGeometry(CD.outerRadius - 0.42, CD.outerRadius - 0.04, a0 + 0.03, a1 - 0.03, H - 0.05),
      edgeIn: arcGeometry(CD.innerRadius - 0.006, CD.innerRadius + 0.006, a0, a1, 0.012),
      edgeOut: arcGeometry(CD.outerRadius - 0.006, CD.outerRadius + 0.006, a0, a1, 0.012),
      kick: arcGeometry(CD.outerRadius - 0.05, CD.outerRadius - 0.03, a0 + 0.03, a1 - 0.03, 0.03),
      pad: arcGeometry(CD.innerRadius - 0.75, CD.outerRadius + 0.12, a0 - 0.1, a1 + 0.1, 0.004),
    }),
    [a0, a1, H],
  )
  const padMat = useRef<THREE.MeshBasicMaterial>(null)
  const ledMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  useFrame(({ clock }, dt) => {
    if (padMat.current) padMat.current.opacity = THREE.MathUtils.damp(padMat.current.opacity, selected ? 0.25 : hovered ? 0.16 : 0, 8, dt)
    const blink = 0.6 + 0.4 * Math.sin(clock.elapsedTime * 4)
    ledMat.color.set(studio.get().systemOnline ? '#29ff9a' : '#ff3c6a').multiplyScalar(2.2 * blink)
  })

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setPointer(true)
    if (studio.get().hoveredItem !== 'control') studio.set({ hoveredItem: 'control' })
  }
  const out = () => {
    setPointer(false)
    if (studio.get().hoveredItem === 'control') studio.set({ hoveredItem: null })
  }
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (touchJustHandled()) return
    studio.set({ selected: 'control' })
  }

  const feeds = ['metrics', 'core', 'sysmap'] as const
  const kb = polar(90, CD.innerRadius + 0.2)
  const ms = polar(70, CD.innerRadius + 0.2)
  const hs = polar(128, CD.innerRadius + 0.22)
  const led = polar(90, CD.innerRadius + 0.05)

  return (
    <group name="main-ai-control-desk">
      <group name="control-desk" position={CD.center} onPointerOver={over} onPointerOut={out} onClick={click}>
        <mesh geometry={geos.pad} position={[0, 0.011, 0]}>
          <meshBasicMaterial ref={padMat} color={COLORS.cyan} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        <MergeStatic>
        {/* badan meja + daun meja putih + tepi neon */}
        <mesh geometry={geos.body} material={MAT.deskDark} castShadow receiveShadow />
        <mesh geometry={geos.kick} material={MAT.neonCyan} position={[0, 0.02, 0]} />
        <mesh geometry={geos.top} material={MAT.deskTop} position={[0, H - 0.05, 0]} castShadow receiveShadow />
        <mesh geometry={geos.edgeIn} material={MAT.rgbA} position={[0, H - 0.062, 0]} />
        <mesh geometry={geos.edgeOut} material={MAT.neonPurple} position={[0, H - 0.062, 0]} />

        {/* 3 monitor besar melengkung */}
        {CD.monitorAngles.map((deg, i) => {
          const [x, z] = polar(deg, CD.monitorRadius)
          const rotY = Math.atan2(-x, -z)
          return (
            <group key={deg} position={[x, H, z]}>
              <Monitor
                powerId="control"
                feed={feeds[i]}
                width={CD.monitorSize[0]}
                height={CD.monitorSize[1]}
                lift={0.2}
                rotationY={rotY}
                index={i}
                curved
              />
            </group>
          )
        })}

        {/* periferal */}
        <group position={[kb[0], H, kb[1]]}>
          <Keyboard />
        </group>
        <group position={[ms[0], H, ms[1]]}>
          <Mouse />
        </group>
        <group position={[hs[0], H, hs[1]]}>
          <HeadsetStand />
        </group>
        {/* tombol & LED status SYSTEM ONLINE di daun meja */}
        <group position={[led[0], H, led[1]]}>
          <B p={[0, 0.006, 0]} s={[0.3, 0.012, 0.05]} m={MAT.carbon} />
          {[-0.1, -0.03, 0.04, 0.11].map((x, i) => (
            <C key={x} p={[x, 0.016, 0]} s={[0.022, 0.008, 0.022]} m={i === 0 ? ledMat : i % 2 ? MAT.neonBlue : MAT.neonPurple} lowPoly />
          ))}
        </group>

        {/* kursi eksekutif di pusat lengkung, menghadap jendela */}
        <group name="chair" position={[0, 0, 0.12]}>
          <ExecutiveChair />
        </group>

        </MergeStatic>

        {/* STEP 5: klik monitor utama = ON/OFF, klik kursi = info */}
        {CD.monitorAngles.map((deg) => {
          const [x, z] = polar(deg, CD.monitorRadius)
          return (
            <HitBox
              key={deg}
              id={`control-mon-${deg}`}
              select="control"
              label="Monitor utama · klik = ON/OFF"
              size={[CD.monitorSize[0] + 0.06, CD.monitorSize[1] + 0.08, 0.16]}
              position={[x, H + 0.2 + CD.monitorSize[1] / 2, z]}
              rotation={[0, Math.atan2(-x, -z), 0]}
              onActivate={() => {
                const next = !studio.get().monitors.control
                setMonitor('control', next)
                notify(`Monitor Control Desk ${next ? 'ON' : 'OFF'}`)
              }}
            />
          )
        })}
        <HitBox id="chair-control" label="Kursi eksekutif · info" size={[0.72, 1.3, 0.72]} position={[0, 0.65, 0.14]} />

        <FloatingLabel text={online ? 'Main AI Control · ONLINE' : 'Main AI Control · OFFLINE'} color={COLORS.cyan} position={[0, 1.9, 0.3]} visible={hovered || selected} />
      </group>

      <Hologram />
    </group>
  )
}

