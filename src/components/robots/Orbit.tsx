import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROBOT_LAYOUT, ROBOTS, robotSelectId, WORK_SPOTS } from '../../config/robots'
import { TRAVEL } from './travel'
import { reactionLevel, studio } from '../../state/store'
import { BlobShadow, RMAT, ROBOT_LIVE, RobotShell, additive, blink, glow } from './common'

const DEF = ROBOTS.find((r) => r.id === 'orbit')!
const ID = robotSelectId('orbit')
const HOVER = 0.95
const G = {
  outer: new THREE.TorusGeometry(0.3, 0.032, 12, 64),
  inner: new THREE.TorusGeometry(0.2, 0.016, 8, 48),
  seg: new THREE.BoxGeometry(0.075, 0.08, 0.06),
  sphere: new THREE.SphereGeometry(1, 24, 16),
  pupil: new THREE.RingGeometry(0.018, 0.032, 24),
  disc: new THREE.CircleGeometry(0.05, 24),
}

/**
 * ORBIT – cincin mekanis giroskopik: cincin luar bersegmen (lampu biru/ungu), cincin dalam,
 * inti energi bercahaya dengan satu mata digital. Idle: cincin berputar halus di dua sumbu,
 * inti berdenyut, dua satelit kecil mengorbit. Diklik: cincin berputar cepat & inti menyala terang.
 */
export function Orbit() {
  const [px, pz] = ROBOT_LAYOUT.orbit
  const float = useRef<THREE.Group>(null)
  const look = useRef<THREE.Group>(null)
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const sats = useRef<THREE.Group>(null)
  const eye = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => ({
      core: glow('#4a7dff', 2.2),
      shell: additive('#a43cff', 0.35),
      blue: glow('#1f8bff', 2.4),
      purple: glow('#a43cff', 2.4),
      pupil: glow('#9ff6ff', 2.6),
      sat: glow('#e9d6ff', 2.2),
    }),
    [],
  )
  const st = useRef({ spin: 1 })

  useFrame(({ clock, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = clock.elapsedTime
    const react = reactionLevel(ID, 2)
    const selected = studio.get().selected === ID
    const s = st.current
    s.spin = THREE.MathUtils.damp(s.spin, react > 0 ? 7 : 1, 3, dt)
    // duduk di kursi WS-03: cincin bertumpu di dudukan
    if (float.current) float.current.position.y = THREE.MathUtils.lerp(HOVER + Math.sin(t * 1.2) * 0.04, (WORK_SPOTS.orbit.seat ?? 0) + 0.37, TRAVEL.orbit.sit)
    if (outer.current) {
      outer.current.rotation.y += dt * 0.5 * s.spin
      outer.current.rotation.x = 0.35 + Math.sin(t * 0.5) * 0.12
    }
    if (inner.current) {
      inner.current.rotation.x += dt * 0.8 * s.spin
      inner.current.rotation.z = Math.sin(t * 0.7) * 0.4
    }
    if (sats.current) sats.current.rotation.y -= dt * 1.4 * s.spin
    if (look.current) {
      const target = selected || react > 0 ? Math.atan2(camera.position.x - px, camera.position.z - pz) : Math.sin(t * 0.25) * 1.4 + 0.6
      let d = target - look.current.rotation.y
      d = Math.atan2(Math.sin(d), Math.cos(d))
      look.current.rotation.y += d * (1 - Math.exp(-2.5 * dt))
    }
    if (eye.current) eye.current.scale.y = blink(t, 5)
    const pulse = 0.8 + 0.2 * Math.sin(t * 2.4)
    const k = 1 + react * 1.2
    mats.core.color.set('#4a7dff').lerp(new THREE.Color('#a43cff'), (Math.sin(t * 0.8) + 1) / 2).multiplyScalar(2.2 * pulse * k)
    mats.shell.opacity = 0.25 + 0.15 * pulse + react * 0.2
    ROBOT_LIVE[ID] && (ROBOT_LIVE[ID].status = react > 0 ? 'Pemindaian 360° aktif' : selected ? 'Mengamati' : 'Memantau jaringan')
  })

  return (
    <group position={[px, 0, pz]}>
      <BlobShadow size={0.75} opacity={0.5} glowColor="#7b6cff" />
      <RobotShell def={DEF} labelY={HOVER + 0.65} padSize={0.85} hit={[0.8, 0.8, 0.8, HOVER]}>
        <group ref={float}>
          {/* cincin luar bersegmen */}
          <group ref={outer}>
            <mesh geometry={G.outer} material={RMAT.graphite} />
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i / 8) * Math.PI * 2
              return (
                <group key={i} position={[Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0]} rotation={[0, 0, a]}>
                  <mesh geometry={G.seg} material={i % 2 ? RMAT.white : RMAT.black} />
                  <mesh geometry={G.seg} material={i % 2 ? mats.blue : mats.purple} position={[0.039, 0, 0]} scale={[0.06, 0.6, 0.7]} />
                </group>
              )
            })}
          </group>
          {/* cincin dalam */}
          <group ref={inner}>
            <mesh geometry={G.inner} material={RMAT.chrome} />
            <mesh geometry={G.inner} material={mats.blue} scale={[1.02, 1.02, 0.3]} />
          </group>
          {/* satelit kecil */}
          <group ref={sats}>
            {[0, Math.PI].map((a) => (
              <mesh key={a} geometry={G.sphere} material={mats.sat} position={[Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42]} scale={0.02} />
            ))}
          </group>
          {/* inti energi + mata (selalu menghadap arah pandang) */}
          <group ref={look}>
            <mesh geometry={G.sphere} material={mats.core} scale={0.085} />
            <mesh geometry={G.sphere} material={mats.shell} scale={0.12} />
            <group position={[0, 0, 0.087]}>
              <mesh geometry={G.disc} material={RMAT.visor} />
              <group ref={eye} position={[0, 0, 0.002]}>
                <mesh geometry={G.pupil} material={mats.pupil} />
              </group>
            </group>
          </group>
        </group>
      </RobotShell>
    </group>
  )
}
