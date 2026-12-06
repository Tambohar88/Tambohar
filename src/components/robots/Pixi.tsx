import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROBOT_LAYOUT, ROBOTS, robotSelectId } from '../../config/robots'
import { reactionLevel, studio } from '../../state/store'
import { BlobShadow, RMAT, ROBOT_LIVE, RobotShell, additive, blink, glow } from './common'
import { TRAVEL } from './travel'
import { WORK_SPOTS } from '../../config/robots'

const DEF = ROBOTS.find((r) => r.id === 'pixi')!
const ID = robotSelectId('pixi')
const R = 0.17
// panel wajah = potongan bola di sisi +Z
const faceGeo = new THREE.SphereGeometry(R + 0.002, 24, 16, Math.PI / 2 - 0.75, 1.5, Math.PI / 2 - 0.55, 1.1)
const sphere = new THREE.SphereGeometry(1, 28, 20)
const cyl = new THREE.CylinderGeometry(1, 1, 1, 12)
const dot = new THREE.CircleGeometry(1, 20)
const happyGeo = new THREE.TorusGeometry(0.02, 0.006, 6, 14, Math.PI)

/**
 * PIXI – bola ungu melayang dengan dua antena berujung cahaya dan proyektor hologram kecil di atas kepala.
 * Bergerak melingkar sambil miring (banking), antena bergoyang, mata berkedip.
 * Diklik: salto kecil + mata senang + hologram membesar.
 */
export function Pixi() {
  const { center, radius, height } = ROBOT_LAYOUT.pixi
  const root = useRef<THREE.Group>(null)
  const float = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const happy = useRef<THREE.Group>(null)
  const antL = useRef<THREE.Group>(null)
  const antR = useRef<THREE.Group>(null)
  const holo = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => ({
      eye: glow('#9ff6ff', 2.2),
      tip: glow('#ff3cf0', 2.6),
      band: glow('#e9d6ff', 1.4),
      thruster: additive('#a43cff', 0.55),
      beam: additive('#38e1ff', 0.12),
      holo: new THREE.MeshBasicMaterial({ color: new THREE.Color('#38e1ff').multiplyScalar(2), wireframe: true, toneMapped: false }),
      holoRing: additive('#ff3cf0', 0.7),
    }),
    [],
  )
  const st = useRef({ a: 0, flip: 0 })

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = clock.elapsedTime
    const g = root.current
    if (!g) return
    const selected = studio.get().selected === ID
    const react = reactionLevel(ID)
    const s = st.current
    // gerak melingkar (melambat saat dipilih)
    const away = TRAVEL.pixi.away
    const speed = away ? 0 : selected ? 0.12 : 0.5
    s.a += speed * dt
    g.position.set(center[0] + Math.cos(s.a) * radius, 0, center[1] + Math.sin(s.a) * radius)
    g.rotation.y = away ? 0 : -s.a // menghadap arah gerak (tangen); saat ke meja kerja mengikuti arah jalan
    if (float.current) {
      // duduk di kursi WS-02: bola turun ke dudukan
      const sit = TRAVEL.pixi.sit
      float.current.position.y = THREE.MathUtils.lerp(height + Math.sin(t * 2.2) * 0.05, (WORK_SPOTS.pixi.seat ?? 0) + R + 0.035, sit) + react * 0.12
      float.current.rotation.z = (-0.22 * (speed / 0.5) * (TRAVEL.pixi.away ? 0 : 1) + Math.sin(t * 1.3) * 0.04) * (1 - sit) // banking ke dalam lingkaran
      // salto saat bereaksi
      s.flip = react > 0 ? (1 - react) * Math.PI * 2 : 0
      float.current.rotation.x = s.flip
    }
    if (shadow.current) shadow.current.scale.setScalar(0.9 - Math.sin(t * 2.2) * 0.05)
    // antena bergoyang
    if (antL.current) antL.current.rotation.z = 0.35 + Math.sin(t * 3.1) * 0.12
    if (antR.current) antR.current.rotation.z = -0.35 + Math.sin(t * 3.1 + 1.2) * 0.12
    // mata
    const b = blink(t, 2)
    if (eyes.current) {
      eyes.current.scale.y = b
      eyes.current.visible = react <= 0
    }
    if (happy.current) happy.current.visible = react > 0
    // hologram
    if (holo.current) {
      holo.current.rotation.y += dt * 1.5
      holo.current.scale.setScalar(1 + react * 0.8 + Math.sin(t * 3) * 0.05)
    }
    mats.thruster.opacity = 0.4 + Math.sin(t * 12) * 0.12
    mats.tip.color.set('#ff3cf0').multiplyScalar(2 + Math.sin(t * 5) * 0.6)
    ROBOT_LIVE[ID] && (ROBOT_LIVE[ID].status = selected ? 'Melayang di tempat' : 'Berkeliling')
  })

  return (
    <group ref={root}>
      <group ref={shadow}>
        <BlobShadow size={0.45} opacity={0.6} glowColor="#a43cff" />
      </group>
      <RobotShell def={DEF} labelY={height + 0.6} padSize={0.6} hit={[0.42, 0.5, 0.42, height]}>
        <group ref={float}>
          {/* badan bola ungu + sabuk putih */}
          <mesh geometry={sphere} material={RMAT.purple} scale={R} />
          <mesh material={RMAT.white} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[R, 0.014, 8, 40]} />
          </mesh>
          <mesh material={mats.band} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
            <torusGeometry args={[R - 0.012, 0.004, 6, 40]} />
          </mesh>
          {/* layar wajah + mata digital */}
          <mesh geometry={faceGeo} material={RMAT.visor} />
          <group ref={eyes} position={[0, 0.03, R - 0.004]}>
            {[-0.05, 0.05].map((x) => (
              <mesh key={x} geometry={dot} material={mats.eye} position={[x, 0, 0]} rotation={[0, x * 1.2, 0]} scale={0.024} />
            ))}
          </group>
          <group ref={happy} position={[0, 0.02, R + 0.002]} visible={false}>
            {[-0.05, 0.05].map((x) => (
              <mesh key={x} geometry={happyGeo} material={mats.eye} position={[x, 0, 0]} />
            ))}
          </group>
          {/* mulut kecil */}
          <mesh geometry={cyl} material={mats.eye} position={[0, -0.035, R - 0.012]} rotation={[Math.PI / 2, 0, 0]} scale={[0.012, 0.004, 0.006]} />
          {/* dua antena */}
          {[
            [antL, -1],
            [antR, 1],
          ].map(([ref, sx]) => (
            <group key={sx as number} ref={ref as RefObject<THREE.Group>} position={[(sx as number) * 0.06, R - 0.03, 0]}>
              <mesh geometry={cyl} material={RMAT.graphite} position={[0, 0.07, 0]} scale={[0.007, 0.14, 0.007]} />
              <mesh geometry={sphere} material={mats.tip} position={[0, 0.15, 0]} scale={0.024} />
            </group>
          ))}
          {/* pendorong bawah */}
          <mesh geometry={cyl} material={RMAT.graphite} position={[0, -R + 0.01, 0]} scale={[0.06, 0.03, 0.06]} />
          <mesh material={mats.thruster} position={[0, -R - 0.06, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.05, 0.12, 16, 1, true]} />
          </mesh>
          {/* hologram mini di atas kepala */}
          <mesh material={mats.beam} position={[0, R + 0.07, 0]}>
            <cylinderGeometry args={[0.06, 0.015, 0.1, 16, 1, true]} />
          </mesh>
          <group ref={holo} position={[0, R + 0.17, 0]}>
            <mesh material={mats.holo}>
              <octahedronGeometry args={[0.045, 0]} />
            </mesh>
            <mesh material={mats.holoRing} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.07, 0.003, 4, 32]} />
            </mesh>
          </group>
        </group>
      </RobotShell>
    </group>
  )
}
