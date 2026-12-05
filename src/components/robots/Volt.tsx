import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROBOT_LAYOUT, ROBOTS, robotSelectId } from '../../config/robots'
import { reactionLevel, studio } from '../../state/store'
import { BlobShadow, RMAT, ROBOT_LIVE, RobotShell, blink, glow, rounded } from './common'
import { TRAVEL } from './travel'

const DEF = ROBOTS.find((r) => r.id === 'volt')!
const ID = robotSelectId('volt')
const G = {
  chassis: rounded(0.3, 0.1, 0.42, 0.04),
  under: rounded(0.27, 0.04, 0.4, 0.015),
  dome: new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  wheel: new THREE.CylinderGeometry(0.055, 0.055, 0.045, 20),
  rim: new THREE.TorusGeometry(0.036, 0.007, 6, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  eye: rounded(0.05, 0.022, 0.006, 0.008),
}
const WHEELS: [number, number][] = [
  [-0.165, 0.13],
  [0.165, 0.13],
  [-0.165, -0.13],
  [0.165, -0.13],
]

/**
 * VOLT – robot kurir berbentuk kendaraan mini merah-hitam, 4 roda, kokpit kubah dengan mata digital,
 * strip & inti energi menyala. Idle: berputar di bantalan pengisian, tiap beberapa detik melakukan
 * putaran drift 360°. Diklik: mode turbo (putaran cepat + lampu berkedip).
 */
export function Volt() {
  const [px, pz] = ROBOT_LAYOUT.volt
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const wheels = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => ({
      energy: glow('#ff3b2e', 2.4),
      amber: glow('#ffb03c', 2.4),
      core: glow('#ff3b2e', 2.5),
      head: glow('#ffffff', 2.4),
      tail: glow('#ff1a3c', 2.2),
      eye: glow('#ffb03c', 2.4),
    }),
    [],
  )
  const st = useRef({ yaw: 0, spin: 0.35, wheel: 0 })

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = clock.elapsedTime
    const s = st.current
    const react = reactionLevel(ID, 2)
    const selected = studio.get().selected === ID
    // pola putar: pelan → drift cepat 360° setiap 6 detik → turbo saat bereaksi
    const cycle = t % 6
    const drift = cycle > 4.6 ? Math.sin(((cycle - 4.6) / 1.4) * Math.PI) : 0
    const away = TRAVEL.volt.away
    const target = away ? 0 : react > 0 ? 9 : selected ? 0.15 : 0.45 + drift * 4.5
    s.spin = THREE.MathUtils.damp(s.spin, target, 4, dt)
    if (away) {
      // menuju meja kerja: berhenti berputar, menghadap arah jalan
      const k = Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2
      s.yaw = THREE.MathUtils.damp(s.yaw, k, 6, dt)
    } else s.yaw += s.spin * dt
    if (root.current) root.current.rotation.y = s.yaw
    // roda berputar sesuai kecepatan putar (diferensial) / kecepatan jalan
    s.wheel += (s.spin + TRAVEL.volt.speed * 3) * dt * 4
    if (wheels.current)
      wheels.current.children.forEach((w, i) => {
        w.rotation.x = (i % 2 ? -1 : 1) * s.wheel
      })
    if (body.current) {
      body.current.position.y = Math.sin(t * 9) * 0.004 * (1 + s.spin * 0.3) + react * Math.abs(Math.sin(t * 16)) * 0.02
      body.current.rotation.z = -Math.min(0.12, s.spin * 0.012) // condong saat drift
    }
    const pulse = 0.7 + 0.3 * Math.sin(t * (react > 0 ? 18 : 4))
    mats.energy.color.set('#ff3b2e').multiplyScalar(2.4 * pulse)
    mats.core.color.set(react > 0 ? '#ffb03c' : '#ff3b2e').multiplyScalar(2.2 + pulse)
    mats.head.color.setScalar(react > 0 && Math.sin(t * 20) > 0 ? 0.6 : 2.4)
    if (eyes.current) eyes.current.scale.y = blink(t, 3)
    ROBOT_LIVE[ID] && (ROBOT_LIVE[ID].status = react > 0 ? 'MODE TURBO!' : selected ? 'Siaga di bantalan' : 'Mengisi daya · berputar')
  })

  const M = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], sc?: [number, number, number] | number, r?: [number, number, number]) => (
    <mesh geometry={geo} material={mat} position={p} scale={sc} rotation={r} />
  )

  return (
    <group position={[px, 0, pz]}>
      <BlobShadow size={0.7} glowColor="#ff3b2e" />
      <group ref={root}>
        <RobotShell def={DEF} labelY={0.75} padSize={0.85} hit={[0.5, 0.36, 0.6, 0.16]}>
          <group ref={wheels}>
            {WHEELS.map(([x, z]) => (
              <group key={`${x}${z}`} position={[x, 0.055, z]}>
                {M(G.wheel, RMAT.rubber, [0, 0, 0], 1, [0, 0, Math.PI / 2])}
                {M(G.rim, RMAT.red, [Math.sign(x) * 0.024, 0, 0], 1, [0, Math.PI / 2, 0])}
                {M(G.box, RMAT.chrome, [Math.sign(x) * 0.025, 0, 0], [0.004, 0.05, 0.01])}
              </group>
            ))}
          </group>
          <group ref={body}>
            {M(G.under, RMAT.black, [0, 0.07, 0])}
            {M(G.chassis, RMAT.red, [0, 0.12, 0])}
            {/* rok samping hitam + strip energi */}
            {[-1, 1].map((sx) => (
              <group key={sx}>
                {M(G.box, RMAT.black, [sx * 0.151, 0.1, 0], [0.008, 0.04, 0.24])}
                {M(G.box, mats.energy, [sx * 0.156, 0.1, 0], [0.004, 0.01, 0.22])}
              </group>
            ))}
            {/* kokpit kubah kaca hitam + mata digital */}
            {M(G.dome, RMAT.visor, [0, 0.17, 0.02])}
            <group ref={eyes} position={[0, 0.215, 0.098]} rotation={[-0.5, 0, 0]}>
              {M(G.eye, mats.eye, [-0.035, 0, 0], 1, [0, 0, 0.18])}
              {M(G.eye, mats.eye, [0.035, 0, 0], 1, [0, 0, -0.18])}
            </group>
            {/* inti energi di belakang kokpit */}
            {M(G.cyl, RMAT.graphite, [0, 0.19, -0.12], [0.045, 0.04, 0.045])}
            {M(G.cyl, mats.core, [0, 0.225, -0.12], [0.035, 0.04, 0.035])}
            {/* spoiler */}
            {[-1, 1].map((sx) => <group key={sx}>{M(G.box, RMAT.black, [sx * 0.08, 0.215, -0.19], [0.015, 0.06, 0.03])}</group>)}
            {M(G.box, RMAT.black, [0, 0.25, -0.2], [0.3, 0.012, 0.07])}
            {M(G.box, mats.amber, [0, 0.257, -0.234], [0.28, 0.006, 0.004])}
            {/* lampu depan & belakang */}
            {[-1, 1].map((sx) => <group key={sx}>{M(G.box, mats.head, [sx * 0.09, 0.12, 0.212], [0.05, 0.018, 0.006])}</group>)}
            {M(G.box, mats.tail, [0, 0.13, -0.212], [0.22, 0.012, 0.006])}
            {M(G.box, RMAT.black, [0, 0.085, 0.22], [0.2, 0.03, 0.02])}
          </group>
        </RobotShell>
      </group>
    </group>
  )
}
