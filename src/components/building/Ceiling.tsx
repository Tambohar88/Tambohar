import * as THREE from 'three'
import { BUILDING, COLORS, HALF_D, HALF_W } from '../../config/layout'
import { useStudio } from '../../state/store'
import { NeonMaterial } from '../NeonMaterial'

/**
 * Plafon: panel putih menghadap ke bawah + strip lampu LED.
 * Sisi atas tidak dirender (backface culling) sehingga dari kamera isometrik
 * bagian dalam tetap terlihat. Tombol "Atap" menampilkan pelat atap dari luar.
 */
export function Ceiling() {
  const roof = useStudio((s) => s.ceiling)
  const H = BUILDING.height
  const lightRows = [-4.4, -2.2, 0.25, 2.8, 4.8]
  return (
    <group>
      {/* permukaan plafon (hanya terlihat dari dalam) */}
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BUILDING.width, BUILDING.depth]} />
        <meshStandardMaterial color={COLORS.white} roughness={0.8} side={THREE.FrontSide} />
      </mesh>
      {/* strip lampu LED plafon */}
      {lightRows.map((z, i) => (
        <mesh key={i} position={[0, H - 0.02, z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[BUILDING.width - 2.5, 0.12]} />
          <NeonMaterial color={i % 2 ? COLORS.cyan : '#d7e6ff'} intensity={1.6} />
        </mesh>
      ))}
      {/* cincin lampu di atas Control Desk */}
      <mesh position={[0, H - 0.03, -3.5]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.6, 1.75, 64]} />
        <NeonMaterial color={COLORS.cyan} intensity={2.2} />
      </mesh>

      {roof && (
        <group>
          <mesh position={[0, H + 0.1, 0]} castShadow>
            <boxGeometry args={[BUILDING.width + 0.4, 0.2, BUILDING.depth + 0.4]} />
            <meshStandardMaterial color={COLORS.panelLight} metalness={0.5} roughness={0.4} transparent opacity={0.92} />
          </mesh>
          {/* skylight */}
          <mesh position={[0, H + 0.21, -3.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[6, 3.4]} />
            <meshStandardMaterial color={COLORS.glass} transparent opacity={0.35} metalness={0.9} roughness={0.05} />
          </mesh>
          {[
            [0, HALF_D + 0.2, BUILDING.width + 0.4, 0.05],
            [0, -HALF_D - 0.2, BUILDING.width + 0.4, 0.05],
          ].map(([x, z, w, d], i) => (
            <mesh key={i} position={[x, H + 0.21, z]}>
              <boxGeometry args={[w, 0.04, d]} />
              <NeonMaterial color={COLORS.neonPurple} intensity={2.5} />
            </mesh>
          ))}
          {[HALF_W + 0.2, -HALF_W - 0.2].map((x, i) => (
            <mesh key={'s' + i} position={[x, H + 0.21, 0]}>
              <boxGeometry args={[0.05, 0.04, BUILDING.depth + 0.4]} />
              <NeonMaterial color={COLORS.neonPurple} intensity={2.5} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}
