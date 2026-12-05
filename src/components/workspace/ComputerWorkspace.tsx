import { WORKSTATIONS } from '../../config/workstations'
import { COLORS, ZONES } from '../../config/layout'
import { Workstation } from './Workstation'

const ZONE = ZONES.find((z) => z.id === 'workspace')!

/** STEP 2-A: 6 workstation (12 monitor) di zona Computer Workspace. */
export function ComputerWorkspace() {
  const cx = (ZONE.x[0] + ZONE.x[1]) / 2
  const cz = (ZONE.z[0] + ZONE.z[1]) / 2
  return (
    <group name="computer-workspace">
      {WORKSTATIONS.map((w, i) => (
        <Workstation key={w.id} def={w} index={i} />
      ))}
      {/* lampu RGB zona: biru di atas, ungu rendah dari lantai */}
      <pointLight position={[cx, 2.6, cz]} color={COLORS.electricBlue} intensity={6} distance={6} decay={1.8} />
      <pointLight position={[cx, 0.35, cz]} color={COLORS.neonPurple} intensity={4} distance={4.5} decay={1.8} />
    </group>
  )
}
