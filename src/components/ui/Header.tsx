import { useEffect, useState } from 'react'
import { ZONES } from '../../config/layout'
import { studio, useStudio } from '../../state/store'
import { setAudio } from '../../audio/audioEngine'
import { Icon, Logo } from './icons'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    // disejajarkan ke pergantian detik → angka detik tidak "melompat" saat timer tertunda
    let t = 0
    const tick = () => {
      const d = new Date()
      setNow(d)
      t = window.setTimeout(tick, 1000 - d.getMilliseconds() + 5)
    }
    t = window.setTimeout(tick, 1000 - new Date().getMilliseconds() + 5)
    return () => window.clearTimeout(t)
  }, [])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')

/** STEP 6: header dashboard – logo, status sistem, area aktif, jam digital, audio, pengaturan. */
export function Header() {
  const online = useStudio((s) => s.systemOnline)
  const audioOn = useStudio((s) => s.audioOn)
  const settingsOpen = useStudio((s) => s.settingsOpen)
  const active = useStudio((s) => s.activeZone)
  const zone = ZONES.find((z) => z.id === active)
  const now = useClock()
  const date = now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <header className="dash-header hide-immersive">
      <div className="brand">
        <Logo />
        <div>
          <div className="brand-name">
            NEO <span>AI</span>
            <em> STUDIO</em>
          </div>
          <div className="brand-sub">Interactive 3D Office</div>
        </div>
      </div>

      <div className="header-center">
        <button
          className={'sys-pill ' + (online ? 'ok' : 'err')}
          onClick={() => studio.set({ selected: 'control' })}
          title="Buka pusat kontrol sistem"
          aria-label={online ? 'System online, buka pusat kontrol' : 'System offline, buka pusat kontrol'}
        >
          <i />
          <span className="sys-long">SYSTEM {online ? 'ONLINE' : 'OFFLINE'}</span>
          <span className="sys-short">{online ? 'ONLINE' : 'OFFLINE'}</span>
        </button>
        <div className="area-chip" style={{ ['--c' as string]: zone?.color ?? '#e9edf7' }}>
          <small>Area</small>
          <b>{zone ? zone.name : 'Seluruh Studio'}</b>
        </div>
      </div>

      <div className="header-right">
        <div className="clock" aria-label="Jam">
          <b>
            {pad(now.getHours())}:{pad(now.getMinutes())}
            <span className="sec">:{pad(now.getSeconds())}</span>
          </b>
          <small>{date}</small>
        </div>
        <button className={'icon-btn' + (audioOn ? ' active' : '')} onClick={() => setAudio(!audioOn)} title={audioOn ? 'Matikan audio' : 'Nyalakan audio'} aria-label={audioOn ? 'Matikan audio' : 'Nyalakan audio'} aria-pressed={audioOn}>
          <Icon name={audioOn ? 'soundOn' : 'soundOff'} />
        </button>
        <button className={'icon-btn' + (settingsOpen ? ' active' : '')} onClick={() => studio.set({ settingsOpen: !settingsOpen })} title="Pengaturan" aria-label="Pengaturan" aria-expanded={settingsOpen}>
          <Icon name="gear" />
        </button>
      </div>
    </header>
  )
}
