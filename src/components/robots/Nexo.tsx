import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROBOT_LAYOUT, ROBOTS, robotSelectId } from '../../config/robots'
import { reactionLevel, studio } from '../../state/store'
import { BlobShadow, RMAT, ROBOT_LIVE, RobotShell, blink, glow, rounded } from './common'
import { TRAVEL } from './travel'
import { WORK_SPOTS } from '../../config/robots'

const DEF = ROBOTS.find((r) => r.id === 'nexo')!
const ID = robotSelectId('nexo')
const SPEED = 0.36 // m/s
const G = {
  head: rounded(0.34, 0.28, 0.28, 0.075),
  visor: rounded(0.28, 0.17, 0.03, 0.04),
  torso: rounded(0.26, 0.24, 0.18, 0.06),
  chest: rounded(0.17, 0.13, 0.025, 0.03),
  pelvis: rounded(0.2, 0.06, 0.14, 0.025),
  foot: rounded(0.075, 0.045, 0.12, 0.02),
  limb: new THREE.CapsuleGeometry(0.032, 0.12, 4, 10),
  leg: new THREE.CapsuleGeometry(0.036, 0.13, 4, 10),
  eye: new THREE.CapsuleGeometry(0.022, 0.035, 4, 10),
  happy: new THREE.TorusGeometry(0.026, 0.008, 6, 16, Math.PI),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  ring: new THREE.TorusGeometry(1, 0.15, 6, 24),
}

/**
 * NEXO – asisten utama. Humanoid mini biru-putih (±1,0 m), kepala kubus membulat,
 * visor dengan mata digital. Berpatroli di lintasan, berhenti untuk mengangguk & melihat sekitar,
 * berkedip acak, dan melambai + mata senang saat diklik.
 */
export function Nexo() {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const happy = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const eyeMat = useMemo(() => glow('#38e1ff', 2.4), [])
  const coreMat = useMemo(() => glow('#38e1ff', 2), [])
  const tipMat = useMemo(() => glow('#1f8bff', 2.6), [])

  // lintasan patroli tertutup
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(ROBOT_LAYOUT.nexoPath.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'),
    [],
  )
  const len = useMemo(() => curve.getLength(), [curve])
  const st = useRef({ u: 0, yaw: 0, walk: 0, phase: 0, pauseUntil: 0, nextStop: 0.17, speedK: 0 })
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), tan: new THREE.Vector3(), cam: new THREE.Vector3() }), [])

  useFrame(({ clock, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = clock.elapsedTime
    const s = st.current
    const g = root.current
    if (!g) return
    const selected = studio.get().selected === ID
    const react = reactionLevel(ID)
    const away = TRAVEL.nexo.away
    const paused = t < s.pauseUntil || selected || react > 0 || away

    // ---- gerak sepanjang lintasan ----
    s.speedK = THREE.MathUtils.damp(s.speedK, paused ? 0 : 1, 6, dt)
    // saat pergi ke meja kerja titik lintasan dibekukan (posisi rumah tetap)
    const step = away ? 0 : (SPEED * s.speedK * dt) / len
    const prevU = s.u
    s.u = (s.u + step) % 1
    // berhenti di beberapa titik untuk "memeriksa" robot lain
    if (!paused && ((prevU < s.nextStop && s.u >= s.nextStop) || (prevU > s.u && s.nextStop < 0.01))) {
      s.pauseUntil = t + 2.8
      s.nextStop = (s.nextStop + 0.33) % 1
    }
    curve.getPointAt(s.u, tmp.p)
    curve.getTangentAt(s.u, tmp.tan)
    g.position.copy(tmp.p)
    // arah hadap: ikuti lintasan, atau menghadap kamera saat dipilih/bereaksi
    let targetYaw = away ? 0 : Math.atan2(tmp.tan.x, tmp.tan.z)
    if ((selected || react > 0) && !away) {
      tmp.cam.copy(camera.position).sub(g.position)
      targetYaw = Math.atan2(tmp.cam.x, tmp.cam.z)
    }
    let dy = targetYaw - s.yaw
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    s.yaw += dy * (1 - Math.exp(-5 * dt))
    g.rotation.y = s.yaw

    // ---- siklus langkah ----
    // berjalan ke/dari meja kerja: langkah kaki ikut bergerak
    const gait = away ? (TRAVEL.nexo.moving ? 1 : 0) : s.speedK
    s.phase += dt * 7.5 * Math.max(s.speedK, gait)
    const sw = Math.sin(s.phase) * 0.55 * Math.max(s.speedK, gait)
    // duduk di kursi meja kerja: badan turun ke dudukan, kaki ke depan, tangan mengetik
    const sit = TRAVEL.nexo.sit
    const seatLift = ((WORK_SPOTS.nexo.seat ?? 0) - 0.25) * sit
    if (legL.current) legL.current.rotation.x = THREE.MathUtils.lerp(sw, -1.45, sit)
    if (legR.current) legR.current.rotation.x = THREE.MathUtils.lerp(-sw, -1.45, sit)
    if (body.current) {
      body.current.position.y = seatLift + Math.abs(Math.cos(s.phase)) * 0.018 * s.speedK + Math.sin(t * 2) * 0.004 + react * Math.abs(Math.sin(t * 9)) * 0.06
      body.current.rotation.z = Math.sin(s.phase) * 0.04 * s.speedK
    }
    // lengan: ayun saat jalan, melambai saat bereaksi
    const typeL = -1.25 + Math.sin(t * 15) * 0.09, typeR = -1.25 + Math.sin(t * 15 + 1.7) * 0.09
    if (armL.current) armL.current.rotation.x = THREE.MathUtils.lerp(-sw * 0.8 + Math.sin(t * 1.6) * 0.04, typeL, sit)
    if (armR.current) {
      const wave = react > 0 ? 1 : 0
      armR.current.rotation.x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(sw * 0.8, typeR, sit), -0.2, wave)
      armR.current.rotation.z = THREE.MathUtils.lerp(-0.06, 2.5 + Math.sin(t * 14) * 0.35, wave)
    }
    // ---- kepala: angguk saat berhenti, menoleh pelan ----
    if (head.current) {
      const stopK = 1 - s.speedK
      const nod = stopK * (Math.sin(t * 5) > 0.3 ? Math.sin(t * 10) * 0.18 : 0)
      head.current.rotation.x = nod * (1 - sit) + react * 0.15 + sit * 0.18
      head.current.rotation.y = stopK * Math.sin(t * 0.9) * 0.45 * (selected ? 0.2 : 1)
      head.current.rotation.z = react * Math.sin(t * 6) * 0.12
    }
    // ---- mata digital ----
    const b = blink(t, 1)
    if (eyes.current) {
      eyes.current.scale.y = react > 0 ? 0.01 : b
      eyes.current.visible = react <= 0
    }
    if (happy.current) happy.current.visible = react > 0
    const pulse = 0.8 + 0.2 * Math.sin(t * 3)
    coreMat.color.setRGB(0.2 * 2 * pulse, 0.85 * 2 * pulse, 1.0 * 2 * pulse)
    tipMat.color.setRGB(0.12 * 2.6, 0.55 * 2.6, 1 * 2.6).multiplyScalar(Math.sin(t * 4) > 0.6 ? 1.6 : 0.8)
    ROBOT_LIVE[ID] && (ROBOT_LIVE[ID].status = selected ? 'Menunggu instruksi' : s.speedK > 0.5 ? 'Patroli' : 'Memeriksa sekitar')
  })

  const M = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], sc?: [number, number, number] | number, r?: [number, number, number]) => (
    <mesh geometry={geo} material={mat} position={p} scale={sc} rotation={r} />
  )

  return (
    <group ref={root}>
      <BlobShadow size={0.6} />
      <RobotShell def={DEF} labelY={1.3} padSize={0.75} hit={[0.6, 1.1, 0.5, 0.55]}>
        <group ref={body}>
          {/* kaki */}
          {[
            [legL, -0.07],
            [legR, 0.07],
          ].map(([ref, x]) => (
            <group key={x as number} ref={ref as RefObject<THREE.Group>} position={[x as number, 0.27, 0]}>
              {M(G.leg, RMAT.white, [0, -0.1, 0])}
              {M(G.foot, RMAT.blue, [0, -0.245, 0.02])}
              {M(G.cyl, RMAT.graphite, [0, -0.17, 0], [0.04, 0.03, 0.04])}
            </group>
          ))}
          {M(G.pelvis, RMAT.graphite, [0, 0.29, 0])}
          {/* badan */}
          {M(G.torso, RMAT.blue, [0, 0.44, 0])}
          {M(G.chest, RMAT.white, [0, 0.455, 0.088])}
          {M(G.cyl, coreMat, [0, 0.455, 0.104], [0.032, 0.006, 0.032], [Math.PI / 2, 0, 0])}
          {M(G.ring, RMAT.chrome, [0, 0.455, 0.104], 0.04)}
          {/* bahu + lengan */}
          {[
            [armL, -1],
            [armR, 1],
          ].map(([ref, sx]) => (
            <group key={sx as number}>
              {M(G.sphere, RMAT.white, [(sx as number) * 0.155, 0.52, 0], 0.048)}
              <group ref={ref as RefObject<THREE.Group>} position={[(sx as number) * 0.16, 0.52, 0]}>
                {M(G.limb, RMAT.white, [(sx as number) * 0.012, -0.1, 0])}
                {M(G.sphere, RMAT.blue, [(sx as number) * 0.016, -0.2, 0], 0.04)}
              </group>
            </group>
          ))}
          {M(G.cyl, RMAT.graphite, [0, 0.585, 0], [0.035, 0.05, 0.035])}
          {/* kepala kubus membulat */}
          <group ref={head} position={[0, 0.6, 0]}>
            {M(G.head, RMAT.white, [0, 0.15, 0])}
            {M(G.visor, RMAT.visor, [0, 0.16, 0.13])}
            <group ref={eyes} position={[0, 0.165, 0.148]}>
              {M(G.eye, eyeMat, [-0.06, 0, 0])}
              {M(G.eye, eyeMat, [0.06, 0, 0])}
            </group>
            <group ref={happy} position={[0, 0.155, 0.148]} visible={false}>
              {M(G.happy, eyeMat, [-0.06, 0, 0])}
              {M(G.happy, eyeMat, [0.06, 0, 0])}
            </group>
            {/* telinga */}
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.178, 0.15, 0]} rotation={[0, 0, Math.PI / 2]}>
                {M(G.cyl, RMAT.blue, [0, 0, 0], [0.055, 0.03, 0.055])}
                {M(G.ring, coreMat, [0, sx * 0.016, 0], [0.035, 0.035, 0.035], [Math.PI / 2, 0, 0])}
              </group>
            ))}
            {/* antena */}
            {M(G.cyl, RMAT.graphite, [0, 0.33, 0], [0.008, 0.08, 0.008])}
            {M(G.sphere, tipMat, [0, 0.38, 0], 0.022)}
          </group>
        </group>
      </RobotShell>
    </group>
  )
}
