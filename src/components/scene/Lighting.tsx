import { COLORS } from '../../config/layout'
import { useStudio } from '../../state/store'

/** Pencahayaan ambient biru & ungu + lampu titik per zona. */
export function Lighting() {
  // STEP 6: grafis 'low' → bayangan dimatikan (hemat 1 pass render)
  const shadows = useStudio((s) => s.gfx !== 'low')
  return (
    <>
      <ambientLight color="#4a5cff" intensity={0.55} />
      <hemisphereLight args={['#6f5bff', '#05060f', 0.6]} />
      {/* cahaya bulan dingin dari kota */}
      <directionalLight
        position={[-18, 26, -14]}
        color="#9fb4ff"
        intensity={0.9}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />
      {/* lampu interior: biru di sisi kiri, ungu di sisi kanan */}
      <pointLight position={[-6, 3.4, -3.5]} color={COLORS.electricBlue} intensity={14} distance={9} decay={1.6} />
      <pointLight position={[0, 3.4, -3.5]} color={COLORS.cyan} intensity={14} distance={8} decay={1.6} />
      <pointLight position={[6, 3.4, -3.5]} color={COLORS.neonPurple} intensity={16} distance={9} decay={1.6} />
      <pointLight position={[-5, 3.4, 3.8]} color={COLORS.magenta} intensity={12} distance={9} decay={1.6} />
      <pointLight position={[5, 3.4, 3.8]} color="#7b6cff" intensity={12} distance={9} decay={1.6} />
      <pointLight position={[0, 3.2, 1]} color="#cfe0ff" intensity={8} distance={8} decay={1.6} />
    </>
  )
}
