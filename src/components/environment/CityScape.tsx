import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { makeFacadeTexture, makeGroundTexture, seeded } from '../textures'
import { NeonMaterial } from '../NeonMaterial'

interface Tower {
  x: number
  z: number
  w: number
  d: number
  h: number
  group: number
}

const PLAZA = { w: 30, d: 24 }

function useTowers() {
  return useMemo(() => {
    const rnd = seeded(2077)
    const towers: Tower[] = []
    const step = 8
    for (let gx = -11; gx <= 11; gx++) {
      for (let gz = -11; gz <= 11; gz++) {
        const x = gx * step + (rnd() - 0.5) * 2.5
        const z = gz * step + (rnd() - 0.5) * 2.5
        if (Math.abs(x) < PLAZA.w / 2 + 6 && Math.abs(z) < PLAZA.d / 2 + 6) continue
        const dist = Math.hypot(x, z)
        if (dist > 92) continue
        if (rnd() < 0.18) continue
        // tinggi maksimum dibatasi jarak agar gedung tidak menutupi kantor dari sudut isometrik mana pun
        const maxH = Math.max(3, (dist - 12) * 0.48)
        towers.push({
          x,
          z,
          w: 3 + rnd() * 3.5,
          d: 3 + rnd() * 3.5,
          h: maxH * (0.45 + rnd() * 0.55),
          group: Math.floor(rnd() * 3),
        })
      }
    }
    return towers
  }, [])
}

const GROUP_STYLE = [
  { tint: '#0d1430', palette: ['#38e1ff', '#8fdcff', '#ffffff'] },
  { tint: '#160d2e', palette: ['#a43cff', '#ff3cf0', '#d9b8ff'] },
  { tint: '#0b0f22', palette: ['#1f8bff', '#38e1ff', '#a43cff'] },
]

/** Kotak gedung: sisi atas & bawah diberi UV ke piksel hitam supaya atap tidak ikut "berjendela". */
const towerGeometry = (() => {
  const g = new THREE.BoxGeometry()
  const uv = g.attributes.uv as THREE.BufferAttribute
  // urutan sisi BoxGeometry: +x, -x, +y, -y, +z, -z (masing-masing 4 verteks)
  for (let i = 8; i < 16; i++) uv.setXY(i, 0.005, 0.005)
  uv.needsUpdate = true
  return g
})()

function TowerGroup({ towers, style, seed }: { towers: Tower[]; style: (typeof GROUP_STYLE)[number]; seed: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const tex = useMemo(() => makeFacadeTexture(seed, style.palette), [seed, style])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new THREE.Object3D()
    towers.forEach((t, i) => {
      d.position.set(t.x, t.h / 2 - 0.6, t.z)
      d.scale.set(t.w, t.h, t.d)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [towers])
  if (!towers.length) return null
  return (
    <instancedMesh ref={ref} args={[towerGeometry, undefined, towers.length]}>
      <meshStandardMaterial
        color={style.tint}
        roughness={0.6}
        metalness={0.5}
        emissive="#ffffff"
        emissiveMap={tex}
        emissiveIntensity={1.15}
      />
    </instancedMesh>
  )
}

/** Atap neon di sebagian gedung tinggi. */
function RoofLights({ towers }: { towers: Tower[] }) {
  const tall = useMemo(() => towers.filter((t) => t.h > 12), [towers])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    tall.forEach((t, i) => {
      d.position.set(t.x, t.h - 1.8, t.z)
      d.scale.set(t.w + 0.14, 0.14, t.d + 0.14)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      c.set(i % 3 === 0 ? COLORS.magenta : i % 3 === 1 ? COLORS.cyan : COLORS.neonPurple).multiplyScalar(2.2)
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [tall])
  if (!tall.length) return null
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, tall.length]}>
      <boxGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/** Kendaraan terbang yang melintas di jalur melingkar. */
function FlyingCars({ count = 36 }: { count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const cars = useMemo(() => {
    const rnd = seeded(99)
    return Array.from({ length: count }, (_, i) => ({
      r: 28 + rnd() * 45,
      y: 7 + rnd() * 16,
      speed: (0.04 + rnd() * 0.06) * (i % 2 ? 1 : -1),
      phase: rnd() * Math.PI * 2,
      color: i % 3 === 0 ? COLORS.magenta : i % 3 === 1 ? COLORS.cyan : '#ffffff',
    }))
  }, [count])
  const d = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const c = new THREE.Color()
    cars.forEach((car, i) => m.setColorAt(i, c.set(car.color).multiplyScalar(3)))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [cars])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const t = clock.elapsedTime
    cars.forEach((car, i) => {
      const a = car.phase + t * car.speed
      d.position.set(Math.cos(a) * car.r, car.y, Math.sin(a) * car.r)
      d.rotation.set(0, -a + (car.speed > 0 ? 0 : Math.PI), 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cars.length]}>
      <boxGeometry args={[0.25, 0.18, 1.1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/** Kubah langit gradasi ungu-biru (tanpa gambar latar). */
function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color('#03040b') },
          mid: { value: new THREE.Color('#130a33') },
          horizon: { value: new THREE.Color('#3a1a6e') },
        },
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top; uniform vec3 mid; uniform vec3 horizon;
          varying vec3 vPos;
          void main() {
            float h = clamp(vPos.y, -0.1, 1.0);
            vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
            c = mix(c, top, smoothstep(0.18, 0.7, h));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[180, 32, 16]} />
    </mesh>
  )
}

/** Menara hologram ikonik di kejauhan. */
function HoloTower() {
  const ring = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.y += dt * 0.3
  })
  return (
    <group position={[-70, 0, -105]} scale={0.8}>
      <mesh position={[0, 30, 0]}>
        <cylinderGeometry args={[2.2, 3.2, 60, 6]} />
        <meshStandardMaterial color="#0b0e22" metalness={0.7} roughness={0.3} />
      </mesh>
      <group ref={ring}>
        {[18, 30, 42, 54].map((y, i) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[4 - i * 0.4, 0.12, 8, 48]} />
            <NeonMaterial color={i % 2 ? COLORS.magenta : COLORS.cyan} intensity={3} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 62, 0]}>
        <octahedronGeometry args={[1.4]} />
        <NeonMaterial color={COLORS.neonPurple} intensity={3} />
      </mesh>
    </group>
  )
}

export function CityScape() {
  const towers = useTowers()
  const groups = useMemo(() => [0, 1, 2].map((g) => towers.filter((t) => t.group === g)), [towers])
  const ground = useMemo(() => {
    const t = makeGroundTexture()
    t.repeat.set(24, 24)
    t.offset.set(0.5, 0.5)
    return t
  }, [])
  return (
    <group name="city">
      <SkyDome />
      <Stars radius={150} depth={30} count={2500} factor={5} saturation={0.6} fade speed={0.6} />

      {/* tanah kota */}
      <mesh name="city-ground" rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <planeGeometry args={[192, 192]} />
        <meshStandardMaterial map={ground} roughness={0.85} metalness={0.2} />
      </mesh>

      {/* plaza tempat kantor berdiri */}
      <mesh name="city-plaza" position={[0, -0.32, 0]} receiveShadow>
        <boxGeometry args={[PLAZA.w, 0.56, PLAZA.d]} />
        <meshStandardMaterial color="#0c0e1a" metalness={0.4} roughness={0.5} />
      </mesh>
      {[
        [0, PLAZA.d / 2, PLAZA.w, 0.06],
        [0, -PLAZA.d / 2, PLAZA.w, 0.06],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, -0.04, z]}>
          <boxGeometry args={[w, 0.05, d]} />
          <NeonMaterial color={COLORS.neonPurple} intensity={2} />
        </mesh>
      ))}
      {[PLAZA.w / 2, -PLAZA.w / 2].map((x, i) => (
        <mesh key={'s' + i} position={[x, -0.04, 0]}>
          <boxGeometry args={[0.06, 0.05, PLAZA.d]} />
          <NeonMaterial color={COLORS.neonPurple} intensity={2} />
        </mesh>
      ))}

      {groups.map((g, i) => (
        <TowerGroup key={i} towers={g} style={GROUP_STYLE[i]} seed={100 + i * 17} />
      ))}
      <RoofLights towers={towers} />
      <FlyingCars />
      <HoloTower />
    </group>
  )
}
