import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { COLORS, PARTITIONS, WALKWAYS, ZONES, type Zone } from '../../config/layout'
import { cameraCommands, studio, useStudio } from '../../state/store'
import { NeonMaterial } from '../NeonMaterial'
import { makeLabelTexture } from '../textures'
import { touchJustHandled } from '../interaction/useSelectable'

const INSET = 0.18
/** STEP 2: label zona yang sudah berisi furnitur dinaikkan agar tidak menempel di meja */
const ZONE_LABEL_Y: Partial<Record<Zone['id'], number>> = { workspace: 2.4, control: 3.3, gaming: 2.75, relax: 2.75, robot: 2.6 }
const Y = 0.004

/** Garis neon persegi panjang di lantai. */
function FloorOutline({ x, z, color, width = 0.05 }: { x: [number, number]; z: [number, number]; color: string; width?: number }) {
  const w = x[1] - x[0]
  const d = z[1] - z[0]
  const cx = (x[0] + x[1]) / 2
  const cz = (z[0] + z[1]) / 2
  const edges: { p: [number, number, number]; s: [number, number] }[] = [
    { p: [cx, Y + 0.002, z[0]], s: [w, width] },
    { p: [cx, Y + 0.002, z[1]], s: [w, width] },
    { p: [x[0], Y + 0.002, cz], s: [width, d] },
    { p: [x[1], Y + 0.002, cz], s: [width, d] },
  ]
  return (
    <>
      {edges.map((e, i) => (
        <mesh key={i} position={e.p} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={e.s} />
          <NeonMaterial color={color} intensity={2.2} />
        </mesh>
      ))}
    </>
  )
}

function ZonePad({ zone }: { zone: Zone }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const hovered = useStudio((s) => s.hoveredZone === zone.id)
  const active = useStudio((s) => s.activeZone === zone.id)
  const showLabel = useStudio((s) => s.labels)
  const x: [number, number] = [zone.x[0] + INSET, zone.x[1] - INSET]
  const z: [number, number] = [zone.z[0] + INSET, zone.z[1] - INSET]
  const cx = (zone.x[0] + zone.x[1]) / 2
  const cz = (zone.z[0] + zone.z[1]) / 2

  useFrame(({ clock }, dt) => {
    if (!mat.current) return
    // STEP 5: zona aktif berdenyut lembut
    const target = hovered ? 0.3 : active ? 0.17 + 0.05 * Math.sin(clock.elapsedTime * 2.4) : 0.1
    mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, target, 8, dt)
  })

  return (
    <group>
      <mesh
        position={[cx, Y, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerOver={(e) => {
          e.stopPropagation()
          studio.set({ hoveredZone: zone.id })
        }}
        onPointerOut={() => studio.get().hoveredZone === zone.id && studio.set({ hoveredZone: null })}
        onClick={(e) => {
          // STEP 6: klik lantai ruangan → panel detail ruangan
          e.stopPropagation()
          if (touchJustHandled()) return
          studio.set({ selected: 'room-' + zone.id })
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          cameraCommands.focusZone(zone.id)
        }}
      >
        <planeGeometry args={[x[1] - x[0], z[1] - z[0]]} />
        <meshStandardMaterial
          ref={mat}
          color={zone.color}
          emissive={zone.color}
          emissiveIntensity={0.35}
          transparent
          opacity={0.1}
          depthWrite={false}
        />
      </mesh>
      <FloorOutline x={x} z={z} color={zone.color} />
      <ZoneMarking zone={zone} />
      {showLabel && <ZoneLabel zone={zone} position={[cx, ZONE_LABEL_Y[zone.id] ?? 0.6, cz]} hovered={hovered} />}
    </group>
  )
}

/** Label zona: sprite berukuran tetap di layar, selalu menghadap kamera. */
function ZoneLabel({ zone, position, hovered }: { zone: Zone; position: [number, number, number]; hovered: boolean }) {
  const { tex, aspect } = useMemo(() => makeLabelTexture(zone.name, zone.color), [zone])
  const ref = useRef<THREE.Sprite>(null)
  useFrame(({ camera, size }, dt) => {
    const sp = ref.current
    if (!sp) return
    const k = THREE.MathUtils.damp(sp.userData.k ?? 1, hovered ? 1.15 : 1, 10, dt)
    sp.userData.k = k
    // kamera ortografis: ukuran dunia = piksel / zoom → label tetap terbaca di semua level zoom
    const px = size.width < 640 ? 20 : 26
    const h = (px / (camera as THREE.OrthographicCamera).zoom) * k
    sp.scale.set(h * aspect, h, 1)
  })
  return (
    <sprite ref={ref} position={position} renderOrder={10} onUpdate={(o) => o.layers.set(1)}>
      <spriteMaterial map={tex} depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

/** Marka lantai khas tiap zona (bukan furnitur – hanya penanda area). */
function ZoneMarking({ zone }: { zone: Zone }) {
  const cx = (zone.x[0] + zone.x[1]) / 2
  const cz = (zone.z[0] + zone.z[1]) / 2
  switch (zone.id) {
    case 'control':
      return (
        <group position={[cx, Y + 0.003, cz - 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <ringGeometry args={[1.55, 1.65, 96]} />
            <NeonMaterial color={COLORS.cyan} intensity={2.4} />
          </mesh>
          <mesh>
            <ringGeometry args={[1.05, 1.1, 96]} />
            <NeonMaterial color={COLORS.electricBlue} intensity={2} opacity={0.7} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.22, 32]} />
            <NeonMaterial color={COLORS.cyan} intensity={1.5} opacity={0.6} />
          </mesh>
        </group>
      )
    case 'robot':
      return (
        <group position={[cx, Y + 0.003, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          {[-1.6, 0, 1.6].map((dx) => (
            <mesh key={dx} position={[dx, 0.8, 0]}>
              <ringGeometry args={[0.55, 0.62, 6]} />
              <NeonMaterial color={COLORS.neonPurple} intensity={2.2} />
            </mesh>
          ))}
        </group>
      )
    case 'gaming':
      return (
        <group position={[cx, Y + 0.003, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          {[-2, -1, 0, 1, 2].map((k) => (
            <mesh key={k} position={[k * 0.9 - 0.5, -1.6, 0]} rotation={[0, 0, Math.PI / 4]}>
              <planeGeometry args={[0.05, 0.9]} />
              <NeonMaterial color={COLORS.magenta} intensity={1.8} opacity={0.7} />
            </mesh>
          ))}
        </group>
      )
    case 'relax':
      return (
        <mesh position={[cx + 0.5, Y + 0.003, cz + 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.3, 1.36, 64, 1, 0, Math.PI * 1.4]} />
          <NeonMaterial color="#7b6cff" intensity={1.8} />
        </mesh>
      )
    case 'workspace':
      return (
        <group position={[cx, Y + 0.003, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          {[-1.2, 0, 1.2].map((dy) => (
            <mesh key={dy} position={[0, dy, 0]}>
              <planeGeometry args={[4.4, 0.025]} />
              <NeonMaterial color={COLORS.electricBlue} intensity={1.5} opacity={0.55} />
            </mesh>
          ))}
        </group>
      )
  }
}

/** Jalur berjalan: lantai lebih terang + chevron cahaya yang mengalir. */
function Walkways() {
  const chevrons = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => {
    const list: { x: number; z: number; rot: number; phase: number }[] = []
    // dari pintu ke koridor (arah -Z)
    for (let z = 5.2; z >= 1.8; z -= 0.85) list.push({ x: 0, z, rot: 0, phase: z })
    // koridor ke kiri & kanan
    for (let x = 1.4; x <= 8; x += 0.95) {
      list.push({ x, z: 0.25, rot: -Math.PI / 2, phase: -x })
      list.push({ x: -x, z: 0.25, rot: Math.PI / 2, phase: -x })
    }
    return list
  }, [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const color = useMemo(() => new THREE.Color(), [])

  useFrame(({ clock }) => {
    const m = chevrons.current
    if (!m) return
    const t = clock.elapsedTime
    items.forEach((it, i) => {
      dummy.position.set(it.x, 0.012, it.z)
      dummy.rotation.set(-Math.PI / 2, 0, it.rot)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      const k = 0.25 + 0.75 * Math.max(0, Math.sin(t * 3 + it.phase * 1.4))
      color.set(COLORS.cyan).multiplyScalar(k * 2.2)
      m.setColorAt(i, color)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  const chevronGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.28, -0.12)
    s.lineTo(0, 0.14)
    s.lineTo(0.28, -0.12)
    s.lineTo(0.28, -0.02)
    s.lineTo(0, 0.24)
    s.lineTo(-0.28, -0.02)
    s.closePath()
    return new THREE.ShapeGeometry(s)
  }, [])

  return (
    <group>
      {WALKWAYS.map((w) => {
        const cx = (w.x[0] + w.x[1]) / 2
        const cz = (w.z[0] + w.z[1]) / 2
        return (
          <mesh key={w.id} position={[cx, Y - 0.001, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w.x[1] - w.x[0] - 0.3, w.z[1] - w.z[0] - 0.1]} />
            <meshStandardMaterial color="#c8d6ff" transparent opacity={0.05} depthWrite={false} />
          </mesh>
        )
      })}
      <instancedMesh ref={chevrons} args={[chevronGeo, undefined, items.length]}>
        <meshBasicMaterial toneMapped={false} transparent opacity={0.9} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}

/** Partisi kaca setinggi 2,6 m (zona belakang) & pagar kaca 1,1 m (zona depan). */
function Partitions() {
  return (
    <group>
      {PARTITIONS.map((p, i) => {
        const dx = p.to[0] - p.from[0]
        const dz = p.to[1] - p.from[1]
        const len = Math.hypot(dx, dz)
        const cx = (p.from[0] + p.to[0]) / 2
        const cz = (p.from[1] + p.to[1]) / 2
        const rot = Math.atan2(dx, dz)
        return (
          <group key={i} position={[cx, 0, cz]} rotation={[0, rot, 0]}>
            <mesh position={[0, p.height / 2, 0]}>
              <boxGeometry args={[0.04, p.height, len]} />
              <meshStandardMaterial
                color={COLORS.glass}
                transparent
                opacity={0.14}
                metalness={0.9}
                roughness={0.05}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, p.height, 0]}>
              <boxGeometry args={[0.07, 0.05, len]} />
              <meshStandardMaterial color={COLORS.trim} metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry args={[0.08, 0.08, len]} />
              <meshStandardMaterial color={COLORS.black} />
            </mesh>
            <mesh position={[0, p.height - 0.08, 0]}>
              <boxGeometry args={[0.05, 0.025, len - 0.1]} />
              <NeonMaterial color={COLORS.neonPurple} intensity={2.4} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function Zones() {
  return (
    <group name="zones">
      {ZONES.map((z) => (
        <ZonePad key={z.id} zone={z} />
      ))}
      <Walkways />
      <Partitions />
    </group>
  )
}
