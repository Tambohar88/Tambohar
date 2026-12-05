import { useMemo, useRef, type ReactNode } from 'react'
import { usePM } from '../../pm/pmStore'
import { robotWorkKey, type RobotWork, type RobotWorkMap } from '../../pm/robotWork'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { robotSelectId, type RobotDef } from '../../config/robots'
import { reactRobot } from '../../state/store'
import { FloatingLabel } from '../FloatingLabel'
import { SelectionPad, useSelectable } from '../interaction/useSelectable'

/* ---------- material cat robot (dipakai bersama) ---------- */
const paint = (color: string, rough = 0.28, metal = 0.25) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
export const RMAT = {
  white: paint('#f2f5fb', 0.25, 0.1),
  blue: paint('#1f6fff', 0.3, 0.35),
  purple: paint('#8a3cff', 0.25, 0.45),
  red: paint('#d91f33', 0.3, 0.4),
  black: paint('#12131c', 0.35, 0.5),
  graphite: paint('#2b2f42', 0.3, 0.8),
  chrome: paint('#dfe4ee', 0.12, 1),
  visor: paint('#05060c', 0.06, 0.6),
  cyanPaint: paint('#3fd6f2', 0.3, 0.3),
  rubber: paint('#0d0e14', 0.85, 0),
}
export const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r)
export const glow = (color: string, k = 2.3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false })
export const additive = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })

/* ---------- kedipan mata (tanpa state, deterministik per robot) ---------- */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}
/** Skala-Y mata: 1 = terbuka, ~0.08 = tertutup. Kadang kedip ganda. */
export function blink(t: number, seed: number) {
  const period = 3.4
  const tt = t + seed * 1.37
  const cycle = Math.floor(tt / period)
  const local = tt - cycle * period
  const start = 0.4 + hash(cycle + seed * 9) * 2.4
  const dbl = hash(cycle * 3 + seed) > 0.72
  const one = (x: number) => (x >= 0 && x < 0.16 ? 1 - Math.sin((x / 0.16) * Math.PI) * 0.92 : 1)
  return Math.min(one(local - start), dbl ? one(local - start - 0.24) : 1)
}

/* ---------- bayangan lembut (blob) ---------- */
let blobTex: THREE.Texture | null = null
function blobTexture() {
  if (blobTex) return blobTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32)
  grd.addColorStop(0, 'rgba(0,0,0,0.65)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  blobTex = new THREE.CanvasTexture(c)
  return blobTex
}
export function BlobShadow({ size, opacity = 1, glowColor }: { size: number; opacity?: number; glowColor?: string }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity, depthWrite: false }), [opacity])
  const ring = useMemo(() => (glowColor ? additive(glowColor, 0.25) : null), [glowColor])
  return (
    <group>
      <mesh position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
        <planeGeometry args={[size, size]} />
      </mesh>
      {ring && (
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ring}>
          <ringGeometry args={[size * 0.32, size * 0.36, 40]} />
        </mesh>
      )}
    </group>
  )
}

/** Posisi dunia terkini tiap robot (dipakai kamera "Fokus" & kartu info). */
export const ROBOT_LIVE: Record<string, { pos: THREE.Vector3; status: string; work?: RobotWork | null }> = {}

/**
 * Pembungkus interaksi robot: hover/klik (memicu reaksi + kartu info), label nama,
 * sorotan lantai, dan pelacakan posisi. Diletakkan di dalam grup yang bergerak (di lantai).
 */
const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false })
const HIT_GEO = new THREE.BoxGeometry(1, 1, 1)

/**
 * `hit`: area sentuh tak terlihat [lebar, tinggi, dalam, pusat-y] (STEP 6) – robot kecil/berongga/berputar
 * (mis. cincin ORBIT) tetap mudah di-tap di HP karena sinar tidak lagi lolos lewat celah model.
 */
export function RobotShell({ def, children, labelY, padSize, hit }: { def: RobotDef; children: ReactNode; labelY: number; padSize: number; hit?: [number, number, number, number] }) {
  const id = robotSelectId(def.id)
  const { hovered, selected, handlers } = useSelectable(id, () => reactRobot(id))
  const ref = useRef<THREE.Group>(null)
  const live = useMemo(() => (ROBOT_LIVE[id] ??= { pos: new THREE.Vector3(), status: 'Idle' }), [id])
  useFrame(() => {
    ref.current?.getWorldPosition(live.pos)
  })
  return (
    <group ref={ref} name={id} {...handlers}>
      <SelectionPad w={padSize} d={padSize} round color={def.color} hovered={hovered} selected={selected} position={[0, 0.015, 0]} />
      {children}
      {hit && <mesh geometry={HIT_GEO} material={HIT_MAT} position={[0, hit[3], 0]} scale={[hit[0], hit[1], hit[2]]} />}
      <FloatingLabel text={`${def.name} · ${def.role}`} color={def.color} position={[0, labelY, 0]} visible={hovered || selected} px={20} />
      <RobotWorkFx def={def} labelY={labelY} padSize={padSize} hideLabel={hovered || selected} />
    </group>
  )
}

/** status kerja semua robot dari Project Manager (berubah hanya saat pekerjaan mulai/selesai) */
export function useRobotWork(): RobotWorkMap {
  const key = usePM(robotWorkKey)
  return useMemo(() => JSON.parse(key) as RobotWorkMap, [key])
}

const WAIT_COLOR = '#ffb03c'
const FX_GEO = { cube: new THREE.BoxGeometry(1, 1, 1) }

/**
 * Robot bekerja: label tugas yang sedang dikerjakan, cincin lantai berdenyut, cincin data berputar
 * dan kepingan data yang naik. "Menunggu" = warna oranye & denyut pelan.
 */
function RobotWorkFx({ def, labelY, padSize, hideLabel }: { def: RobotDef; labelY: number; padSize: number; hideLabel: boolean }) {
  const work = useRobotWork()[def.id] ?? null
  const id = robotSelectId(def.id)
  const working = work?.state === 'working'
  const color = working ? def.color : WAIT_COLOR
  const mats = useMemo(() => ({ pulse: additive(color, 0.5), ring: additive(color, 0.55), bit: glow(color, 2.2) }), [color])
  const pulse = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Group>(null)
  const bits = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ROBOT_LIVE[id]) ROBOT_LIVE[id].work = work
    if (!work) return
    const t = clock.elapsedTime
    const speed = working ? 1.4 : 0.6
    const ph = (t * speed) % 1
    if (pulse.current) {
      pulse.current.scale.setScalar(1 + ph * 0.9)
      ;(pulse.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - ph)
    }
    if (ring.current) ring.current.rotation.y = t * (working ? 2.2 : 0.6)
    if (bits.current)
      bits.current.children.forEach((c, i) => {
        const k = (t * (working ? 0.7 : 0.25) + i / 6) % 1
        c.position.y = labelY * (0.15 + k * 0.75)
        c.scale.setScalar(0.035 * (1 - k * 0.6))
        c.visible = working || i % 2 === 0
      })
  })
  if (!work) return null
  const r = padSize * 0.55
  return (
    <group name={id + '-work'}>
      <mesh ref={pulse} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.pulse}>
        <ringGeometry args={[r * 0.9, r, 48]} />
      </mesh>
      <group ref={ring} position={[0, labelY * 0.55, 0]}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh key={i} material={mats.ring} position={[Math.cos((i / 8) * Math.PI * 2) * r, 0, Math.sin((i / 8) * Math.PI * 2) * r]} rotation={[0, -(i / 8) * Math.PI * 2, 0]} scale={[0.012, 0.012, r * 0.45]} geometry={FX_GEO.cube} />
        ))}
      </group>
      <group ref={bits}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} material={mats.bit} geometry={FX_GEO.cube} position={[Math.cos(i * 2.1) * r * 0.75, 0, Math.sin(i * 2.1) * r * 0.75]} />
        ))}
      </group>
      <FloatingLabel
        text={`${def.name} · ${work.text}${work.count > 1 ? ` (+${work.count - 1})` : ''}`}
        color={color}
        position={[0, labelY + 0.02, 0]}
        visible={!hideLabel}
        px={18}
      />
    </group>
  )
}
