import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROBOT_LAYOUT, ROBOTS, robotSelectId } from '../../config/robots'
import { reactionLevel, studio } from '../../state/store'
import { BlobShadow, RMAT, ROBOT_LIVE, RobotShell, additive, blink, glow, rounded } from './common'
import { TRAVEL } from './travel'
import { WORK_SPOTS } from '../../config/robots'

const DEF = ROBOTS.find((r) => r.id === 'lumi')!
const ID = robotSelectId('lumi')
const HOVER = 0.95
const G = {
  body: new THREE.CapsuleGeometry(0.12, 0.2, 8, 24),
  visor: new THREE.SphereGeometry(1, 24, 16),
  eye: new THREE.CapsuleGeometry(0.014, 0.03, 4, 10),
  feather: rounded(0.2, 0.012, 0.06, 0.006),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  sphere: new THREE.SphereGeometry(1, 16, 12),
}

/**
 * LUMI – kapsul putih-cyan melayang dengan sepasang sayap mekanis (3 bilah per sisi).
 * Idle: melayang naik-turun, sayap mengepak pelan, berputar lambat melihat sekitar.
 * Diklik: sayap mengepak cepat, naik, lampu bersinar lebih terang.
 */
export function Lumi() {
  const [px, pz] = ROBOT_LAYOUT.lumi
  const yawG = useRef<THREE.Group>(null)
  const float = useRef<THREE.Group>(null)
  const wingL = useRef<THREE.Group>(null)
  const wingR = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => ({
      eye: glow('#38e1ff', 2.4),
      band: glow('#38e1ff', 2.2),
      edge: glow('#38e1ff', 2.2),
      thrust: additive('#38e1ff', 0.35),
      halo: additive('#38e1ff', 0.25),
    }),
    [],
  )
  const st = useRef({ flap: 0 })

  useFrame(({ clock, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = clock.elapsedTime
    const react = reactionLevel(ID, 2)
    const selected = studio.get().selected === ID
    const s = st.current
    if (float.current) {
      // duduk di kursi WS-01: turun ke dudukan, pendorong padam
      const sit = TRAVEL.lumi.sit
      float.current.position.y = THREE.MathUtils.lerp(HOVER + Math.sin(t * 1.6) * 0.06, (WORK_SPOTS.lumi.seat ?? 0) + 0.25, sit) + react * 0.25
      float.current.rotation.x = Math.sin(t * 1.1) * 0.05 * (1 - sit) + sit * 0.12
      mats.thrust.visible = mats.halo.visible = sit < 0.5
    }
    if (yawG.current) {
      // menoleh pelan; menghadap kamera saat dipilih
      const look = TRAVEL.lumi.away ? 0 : selected || react > 0 ? Math.atan2(camera.position.x - px, camera.position.z - pz) : Math.sin(t * 0.35) * 1.2
      let d = look - yawG.current.rotation.y
      d = Math.atan2(Math.sin(d), Math.cos(d))
      yawG.current.rotation.y += d * (1 - Math.exp(-3 * dt))
    }
    s.flap += dt * (react > 0 ? 22 : 3.2)
    const f = Math.sin(s.flap) * (react > 0 ? 0.55 : 0.22)
    if (wingL.current) wingL.current.rotation.z = 0.25 + f
    if (wingR.current) wingR.current.rotation.z = -0.25 - f
    if (eyes.current) eyes.current.scale.y = blink(t, 4)
    if (shadow.current) shadow.current.scale.setScalar(1 - Math.sin(t * 1.6) * 0.06 - react * 0.2)
    const k = 1 + react * 0.8
    mats.band.color.set('#38e1ff').multiplyScalar(2 * k * (0.85 + 0.15 * Math.sin(t * 2)))
    mats.thrust.opacity = 0.28 + 0.1 * Math.sin(t * 10) + react * 0.2
    ROBOT_LIVE[ID] && (ROBOT_LIVE[ID].status = react > 0 ? 'Terbang memeriksa sensor' : selected ? 'Menyimak' : 'Melayang tenang')
  })

  const Wing = ({ side }: { side: 1 | -1 }) => (
    <group ref={side < 0 ? wingL : wingR} position={[side * 0.1, 0.06, -0.06]}>
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[0, side * (0.25 + i * 0.12), side * (-0.15 - i * 0.28)]}>
          <mesh geometry={G.feather} material={RMAT.white} position={[side * (0.11 - i * 0.012), 0, 0]} scale={[1 - i * 0.18, 1, 1]} />
          <mesh geometry={G.cyl} material={mats.edge} position={[side * (0.11 - i * 0.012), -0.007, 0.03]} rotation={[0, 0, Math.PI / 2]} scale={[0.003, 0.19 * (1 - i * 0.18), 0.003]} />
        </group>
      ))}
      <mesh geometry={G.sphere} material={RMAT.graphite} scale={0.025} />
    </group>
  )

  return (
    <group position={[px, 0, pz]}>
      <group ref={shadow}>
        <BlobShadow size={0.55} opacity={0.55} glowColor="#38e1ff" />
      </group>
      <RobotShell def={DEF} labelY={HOVER + 0.6} padSize={0.7} hit={[0.55, 0.7, 0.55, HOVER]}>
        <group ref={float}>
          <group ref={yawG}>
            {/* badan kapsul */}
            <mesh geometry={G.body} material={RMAT.white} />
            <mesh material={mats.band} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
              <torusGeometry args={[0.121, 0.008, 8, 40]} />
            </mesh>
            <mesh material={RMAT.cyanPaint} position={[0, -0.2, 0]} scale={[0.09, 0.03, 0.09]} geometry={G.cyl} />
            {/* visor oval + mata */}
            <mesh geometry={G.visor} material={RMAT.visor} position={[0, 0.07, 0.07]} scale={[0.09, 0.055, 0.06]} />
            <group ref={eyes} position={[0, 0.072, 0.126]}>
              {[-0.035, 0.035].map((x) => (
                <mesh key={x} geometry={G.eye} material={mats.eye} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
              ))}
            </group>
            {/* kubah cahaya atas */}
            <mesh geometry={G.sphere} material={mats.band} position={[0, 0.235, 0]} scale={[0.04, 0.02, 0.04]} />
            <Wing side={-1} />
            <Wing side={1} />
            {/* pendorong */}
            <mesh material={mats.thrust} position={[0, -0.32, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.07, 0.18, 20, 1, true]} />
            </mesh>
            <mesh material={mats.halo} position={[0, -0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.1, 0.006, 6, 32]} />
            </mesh>
          </group>
        </group>
      </RobotShell>
    </group>
  )
}
