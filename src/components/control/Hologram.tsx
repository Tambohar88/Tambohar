import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import * as THREE from 'three'
import { COLORS, ZONES } from '../../config/layout'
import { CONTROL_DESK, WORKSTATIONS } from '../../config/workstations'
import { isScreenOn, studio } from '../../state/store'
import { B, C, GEO, MAT } from '../furniture/kit'

const MAP_SCALE = 0.065
const MAP_Y = 1.55
const CORE_Y = 2.35

function additive(color: string, opacity: number) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
}

/** Papan status "NEO AI STUDIO · SYSTEM ONLINE" (kanvas dinamis). */
function useStatusBoard() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 128
    const ctx = c.getContext('2d')!
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    let last = ''
    const draw = (online: boolean, active: number, blink: boolean) => {
      const key = `${online}${active}${blink}`
      if (key === last) return
      last = key
      ctx.clearRect(0, 0, 512, 128)
      ctx.fillStyle = 'rgba(8,20,40,0.55)'
      ctx.fillRect(0, 0, 512, 128)
      ctx.strokeStyle = online ? '#38e1ff' : '#ff3c6a'
      ctx.lineWidth = 3
      ctx.strokeRect(3, 3, 506, 122)
      ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#e9f6ff'
      ctx.fillText('NEO AI STUDIO', 256, 50)
      ctx.font = 'bold 28px monospace'
      ctx.fillStyle = online ? '#29ff9a' : '#ff3c6a'
      ctx.fillText((blink ? '● ' : '○ ') + (online ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'), 256, 92)
      ctx.font = '16px monospace'
      ctx.fillStyle = 'rgba(200,230,255,0.75)'
      ctx.fillText(online ? `${active}/6 WORKSTATION AKTIF · AI CORE 100%` : 'SEMUA LAYANAN DIHENTIKAN', 256, 116)
      tex.needsUpdate = true
    }
    return { tex, draw }
  }, [])
}

/**
 * Panel hologram 3D di depan jendela panorama:
 * proyektor, kerucut cahaya, inti AI berputar, peta mini studio dengan node workstation
 * (menyala sesuai status monitor), paket data yang mengalir ke inti, partikel naik.
 */
export function Hologram() {
  const root = useRef<THREE.Group>(null)
  const core = useRef<THREE.Group>(null)
  const rings = useRef<THREE.Group>(null)
  const packets = useRef<THREE.InstancedMesh>(null)
  const nodes = useRef<THREE.InstancedMesh>(null)
  const points = useRef<THREE.Points>(null)
  const scale = useRef(1)
  const board = useStatusBoard()

  const mats = useMemo(
    () => ({
      cone: additive(COLORS.cyan, 0.07),
      wire: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.cyan).multiplyScalar(2), wireframe: true, toneMapped: false }),
      inner: additive(COLORS.magenta, 0.55),
      ring: additive(COLORS.cyan, 0.75),
      ring2: additive(COLORS.neonPurple, 0.75),
      line: new THREE.LineBasicMaterial({ color: COLORS.cyan, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
      zones: ZONES.map((z) => additive(z.color, 0.32)),
      node: new THREE.MeshBasicMaterial({ toneMapped: false }),
      packet: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2.5), toneMapped: false }),
      points: new THREE.PointsMaterial({
        color: COLORS.cyan,
        size: 3,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    }),
    [],
  )

  // posisi node workstation pada peta mini (relatif terhadap pusat hologram)
  const [hx] = CONTROL_DESK.hologram
  const nodePos = useMemo(
    () => WORKSTATIONS.map((w) => new THREE.Vector3((w.position[0] - 0) * MAP_SCALE, MAP_Y + 0.03, (w.position[2] - 0) * MAP_SCALE)),
    [],
  )
  const corePos = useMemo(() => new THREE.Vector3(0, CORE_Y, 0), [])
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const arr: number[] = []
    nodePos.forEach((p) => arr.push(p.x, p.y, p.z, corePos.x, corePos.y, corePos.z))
    // node kontrol (pusat peta) ke inti
    arr.push(hx * MAP_SCALE, MAP_Y, -3.5 * MAP_SCALE, 0, CORE_Y, 0)
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
    return g
  }, [nodePos, corePos, hx])

  const particleGeo = useMemo(() => {
    const n = 140
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const seed = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      seed[i] = Math.random()
      const a = Math.random() * Math.PI * 2
      const r = 0.1 + Math.random() * 0.45
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = 0.4 + Math.random() * 2.4
      pos[i * 3 + 2] = Math.sin(a) * r
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.userData.seed = seed
    return g
  }, [])

  const d = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useFrame(({ clock }, dt) => {
    const s = studio.get()
    const t = clock.elapsedTime
    const online = s.systemOnline
    scale.current = THREE.MathUtils.damp(scale.current, online ? 1 : 0.001, 4, dt)
    if (root.current) {
      root.current.scale.setScalar(scale.current)
      root.current.visible = scale.current > 0.01
    }
    if (core.current) {
      core.current.rotation.y += dt * 0.6
      core.current.rotation.x = Math.sin(t * 0.4) * 0.3
      const pulse = 1 + Math.sin(t * 3) * 0.06
      core.current.scale.setScalar(pulse)
    }
    if (rings.current) {
      rings.current.children[0].rotation.z += dt * 0.9
      rings.current.children[1].rotation.z -= dt * 0.6
    }
    // node: hijau-cyan bila monitor ON, magenta redup bila OFF
    let active = 0
    if (nodes.current) {
      WORKSTATIONS.forEach((w, i) => {
        const on = isScreenOn(s, w.id)
        if (on) active++
        d.position.copy(nodePos[i])
        d.scale.setScalar(on ? 0.05 + Math.sin(t * 4 + i) * 0.008 : 0.035)
        d.updateMatrix()
        nodes.current!.setMatrixAt(i, d.matrix)
        nodes.current!.setColorAt(i, col.set(on ? COLORS.cyan : '#ff3c6a').multiplyScalar(on ? 2.4 : 1.2))
      })
      nodes.current.instanceMatrix.needsUpdate = true
      if (nodes.current.instanceColor) nodes.current.instanceColor.needsUpdate = true
    }
    // paket data mengalir dari workstation aktif ke inti AI
    if (packets.current) {
      nodePos.forEach((p, i) => {
        const on = isScreenOn(s, WORKSTATIONS[i].id)
        for (let k = 0; k < 2; k++) {
          const ph = (t * 0.45 + i * 0.17 + k * 0.5) % 1
          d.position.lerpVectors(p, corePos, ph)
          d.scale.setScalar(on ? 0.022 : 0)
          d.updateMatrix()
          packets.current!.setMatrixAt(i * 2 + k, d.matrix)
        }
      })
      packets.current.instanceMatrix.needsUpdate = true
    }
    // partikel naik
    if (points.current) {
      const pos = points.current.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * (0.25 + (particleGeo.userData.seed[i] as number) * 0.5)
        if (y > 2.9) y = 0.4
        pos.setY(i, y)
      }
      pos.needsUpdate = true
    }
    board.draw(online, active, Math.floor(t * 2) % 2 === 0)
  })

  return (
    <group name="hologram" position={CONTROL_DESK.hologram}>
      {/* ===== PROYEKTOR (selalu terlihat) ===== */}
      <C p={[0, 0.15, 0]} s={[0.9, 0.3, 0.9]} m={MAT.deskDark} />
      <C p={[0, 0.31, 0]} s={[0.8, 0.02, 0.8]} m={MAT.carbon} />
      <mesh geometry={GEO.fan} material={MAT.neonCyan} position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.72, 0.72, 0.4]} />
      <C p={[0, 0.33, 0]} s={[0.4, 0.02, 0.4]} m={MAT.neonWhite} />
      {[0, 1, 2, 3].map((i) => (
        <B key={i} p={[Math.cos((i * Math.PI) / 2) * 0.452, 0.15, Math.sin((i * Math.PI) / 2) * 0.452]} r={[0, -(i * Math.PI) / 2, 0]} s={[0.006, 0.18, 0.05]} m={MAT.rgbA} />
      ))}

      {/* ===== HOLOGRAM (mengecil saat sistem offline) ===== */}
      <group ref={root}>
        <mesh material={mats.cone} position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.75, 0.2, 2.5, 32, 1, true]} />
        </mesh>

        {/* peta mini studio (skala 1:15) */}
        <group position={[0, MAP_Y, 0]}>
          {ZONES.map((z, i) => (
            <mesh
              key={z.id}
              material={mats.zones[i]}
              position={[((z.x[0] + z.x[1]) / 2) * MAP_SCALE, 0, ((z.z[0] + z.z[1]) / 2 - 0) * MAP_SCALE]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[(z.x[1] - z.x[0]) * MAP_SCALE * 0.92, (z.z[1] - z.z[0]) * MAP_SCALE * 0.92, 1]}
              geometry={GEO.plane}
            />
          ))}
          <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.ring}>
            <ringGeometry args={[0.72, 0.735, 64]} />
          </mesh>
        </group>
        <instancedMesh ref={nodes} args={[GEO.sphere, mats.node, WORKSTATIONS.length]} />
        <lineSegments geometry={lineGeo} material={mats.line} />
        <instancedMesh ref={packets} args={[GEO.sphere, mats.packet, WORKSTATIONS.length * 2]} />

        {/* inti AI */}
        <group position={[0, CORE_Y, 0]}>
          <group ref={core}>
            <mesh material={mats.wire}>
              <icosahedronGeometry args={[0.3, 1]} />
            </mesh>
            <mesh material={mats.inner}>
              <icosahedronGeometry args={[0.15, 0]} />
            </mesh>
          </group>
          <group ref={rings}>
            <mesh material={mats.ring} rotation={[Math.PI / 2.6, 0, 0]}>
              <torusGeometry args={[0.45, 0.008, 6, 64]} />
            </mesh>
            <mesh material={mats.ring2} rotation={[Math.PI / 1.7, 0.4, 0]}>
              <torusGeometry args={[0.52, 0.008, 6, 64]} />
            </mesh>
          </group>
        </group>

        <points ref={points} geometry={particleGeo} material={mats.points} />

        {/* indikator SYSTEM ONLINE melayang, selalu menghadap kamera */}
        <Billboard position={[0, 3.15, 0]}>
          <mesh>
            <planeGeometry args={[1.7, 0.425]} />
            <meshBasicMaterial map={board.tex} transparent toneMapped={false} depthWrite={false} />
          </mesh>
        </Billboard>
      </group>
      <pointLight position={[0, 2.2, 0.3]} color={COLORS.cyan} intensity={5} distance={4.5} decay={1.8} />
    </group>
  )
}
