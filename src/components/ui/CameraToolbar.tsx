import { cameraCommands } from '../../state/store'
import { useFullscreen } from '../../hooks/useFullscreen'
import { Icon } from './icons'

/** STEP 6: toolbar kamera mengambang (desktop: bawah-tengah, iPhone: kolom kanan). */
export function CameraToolbar() {
  const { isFullscreen, toggle } = useFullscreen()
  const B = ({ icon, title, onClick, cls = '' }: { icon: string; title: string; onClick: () => void; cls?: string }) => (
    <button className={'tool-btn ' + cls} title={title} aria-label={title} onClick={onClick}>
      <Icon name={icon} />
    </button>
  )
  return (
    <div className="cam-toolbar" role="toolbar" aria-label="Kontrol kamera">
      <div className="tool-group hide-immersive">
        <B icon="plus" title="Zoom in" onClick={() => cameraCommands.zoomIn()} />
        <B icon="minus" title="Zoom out" onClick={() => cameraCommands.zoomOut()} />
        <B icon="rotL" title="Putar kiri 45°" onClick={() => cameraCommands.rotate(-45)} cls="desk-only" />
        <B icon="rotR" title="Putar kanan 45°" onClick={() => cameraCommands.rotate(45)} />
        <B icon="top" title="Tampak atas" onClick={() => cameraCommands.topView()} cls="desk-only" />
        <B icon="home" title="Reset kamera" onClick={() => cameraCommands.reset()} />
      </div>
      <div className="tool-group">
        <B icon={isFullscreen ? 'exitFullscreen' : 'fullscreen'} title={isFullscreen ? 'Keluar fullscreen' : 'Fullscreen'} onClick={toggle} />
      </div>
    </div>
  )
}
