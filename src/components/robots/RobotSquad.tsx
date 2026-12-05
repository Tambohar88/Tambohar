import { Nexo } from './Nexo'
import { Pixi } from './Pixi'
import { Volt } from './Volt'
import { Lumi } from './Lumi'
import { Orbit } from './Orbit'

/** STEP 4: lima robot original di AI Robot Area. */
export function RobotSquad() {
  return (
    <group name="robot-squad">
      <Nexo />
      <Pixi />
      <Volt />
      <Lumi />
      <Orbit />
    </group>
  )
}
