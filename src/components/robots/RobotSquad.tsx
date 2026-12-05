import { Nexo } from './Nexo'
import { Pixi } from './Pixi'
import { Volt } from './Volt'
import { Lumi } from './Lumi'
import { Orbit } from './Orbit'
import { Commute } from './travel'

/** STEP 4: lima robot original di AI Robot Area. */
export function RobotSquad() {
  return (
    <group name="robot-squad">
      {/* robot berjalan ke meja kerja saat mengerjakan tugas Project Manager */}
      <Commute id="nexo"><Nexo /></Commute>
      <Commute id="pixi"><Pixi /></Commute>
      <Commute id="volt"><Volt /></Commute>
      <Commute id="lumi"><Lumi /></Commute>
      <Commute id="orbit"><Orbit /></Commute>
    </group>
  )
}
