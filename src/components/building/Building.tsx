import { BUILDING, COLORS, HALF_D, HALF_W, WALLS } from '../../config/layout'
import { Floor } from './Floor'
import { Wall } from './Wall'
import { Ceiling } from './Ceiling'
import { AutoDoor } from './AutoDoor'

/** Kerangka bangunan: lantai, 4 dinding, pilar sudut, plafon, pintu otomatis. */
export function Building() {
  const corners: [number, number][] = [
    [-HALF_W, -HALF_D],
    [HALF_W, -HALF_D],
    [-HALF_W, HALF_D],
    [HALF_W, HALF_D],
  ]
  return (
    <group name="building">
      <Floor />
      {WALLS.map((w) => (
        <Wall key={w.id} def={w} />
      ))}
      {corners.map(([x, z], i) => (
        <mesh key={i} position={[x, BUILDING.height / 2, z]} castShadow>
          <boxGeometry args={[0.42, BUILDING.height + 0.02, 0.42]} />
          <meshStandardMaterial color={COLORS.white} metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      <Ceiling />
      <AutoDoor />
    </group>
  )
}
