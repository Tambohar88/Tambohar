import { DigitalParticles } from '../effects/DigitalParticles'
import { RobotSquad } from '../robots/RobotSquad'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { AdaptiveGraphics } from './AdaptiveGraphics'
import * as THREE from 'three'
import { CameraRig } from './CameraRig'
import { Lighting } from './Lighting'
import { Effects } from './Effects'
import { Building } from '../building/Building'
import { Zones } from '../zones/Zones'
import { CityScape } from '../environment/CityScape'
import { cameraCommands, studio } from '../../state/store'
import { ComputerWorkspace } from '../workspace/ComputerWorkspace'
import { ControlDesk } from '../control/ControlDesk'
import { FurnitureDrivers } from '../furniture/Drivers'
import { GamingLounge } from '../lounge/GamingLounge'
import { LightModeDriver } from '../lounge/lights'
import { RelaxingCorner } from '../relax/RelaxingCorner'
import { usePM } from '../../pm/pmStore'

const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|Android/i.test(navigator.userAgent)

export function Scene() {
  // STEP 7: rendering 3D dijeda saat AI Project Manager menutupi layar (hemat GPU/baterai)
  const paused = usePM((s) => s.open)
  return (
    <Canvas
      frameloop={paused ? 'never' : 'always'}
      shadows="percentage"
      dpr={isMobile ? [1, 1.75] : [1, 2]}
      gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene, get }) => {
        // hanya mode dev: akses scene untuk pengujian otomatis
        if (import.meta.env.DEV) {
          const w = window as unknown as Record<string, unknown>
          w.__neo = get
          w.__studio = studio
          // fokus + putar kamera untuk screenshot uji
          w.__focus = (x: number, z: number, span: number, rot: number) => {
            cameraCommands.rotate(rot)
            window.setTimeout(() => cameraCommands.focusPoint(x, z, span), 650)
          }
        }
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        scene.background = new THREE.Color('#05060f')
        scene.fog = new THREE.Fog('#0b0820', 150, 330)
      }}
      onPointerMissed={() => studio.set({ hoveredZone: null, hoveredItem: null })}
    >
      <CameraRig />
      <Lighting />
      <CityScape />
      <Building />
      <Zones />
      {/* STEP 2 */}
      <FurnitureDrivers />
      <ComputerWorkspace />
      <ControlDesk />
      {/* STEP 3 */}
      <LightModeDriver />
      <GamingLounge />
      <RelaxingCorner />
      {/* STEP 4: AI Robot Area – 5 robot original */}
      <RobotSquad />
      {/* STEP 5: partikel data digital */}
      <DigitalParticles />
      {/* Pantulan lembut (tanpa unduhan HDR): panel cahaya biru/ungu untuk material logam & kaca */}
      <Environment resolution={64} frames={1} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={3} color="#38e1ff" position={[0, 6, -8]} scale={[16, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#a43cff" position={[-10, 4, 4]} rotation={[0, Math.PI / 2, 0]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#e9edf7" position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 8, 1]} />
      </Environment>
      <Effects />
      {/* STEP 6: grafis adaptif (DPR, bayangan, bloom, pantulan, partikel) */}
      <AdaptiveGraphics />
    </Canvas>
  )
}
