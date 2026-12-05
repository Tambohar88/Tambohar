import { Scene } from './components/scene/Scene'
import { Hud } from './components/ui/Hud'
import { installUiSounds } from './audio/audioEngine'

installUiSounds()

export default function App() {
  return (
    <div className="app">
      <Scene />
      <Hud />
    </div>
  )
}
