import type { ReactNode } from 'react'
import { ZONES, BUILDING } from '../../config/layout'
import { WORKSTATIONS } from '../../config/workstations'
import { ROBOTS, robotSelectId } from '../../config/robots'
import { brewCoffee, isScreenOn, notify, reactRobot, setAllMonitors, studio, useStudio } from '../../state/store'
import { LOUNGE_LIGHT_INFO, RELAX_LIGHT_INFO } from '../lounge/lights'
import { goRoom } from './Sidebar'
import { Icon } from './icons'
import { ROOM_NAV, type RoomKey } from './rooms'
import { openPM } from '../../pm/pmStore'

function Tile({ label, value, tone }: { label: string; value: ReactNode; tone?: 'ok' | 'off' | 'err' }) {
  return (
    <div className={'tile' + (tone ? ' ' + tone : '')}>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  )
}

interface Row {
  id: string
  label: string
  sub?: string
  dot?: 'ok' | 'off'
  color?: string
}

function ObjectList({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <>
      <div className="section-title">{title}</div>
      <ul className="obj-list">
        {rows.map((r) => (
          <li key={r.id}>
            <button onClick={() => studio.set({ selected: r.id })} style={r.color ? { ['--c' as string]: r.color } : undefined}>
              <i className={r.dot ?? 'tint'} />
              <span>
                <b>{r.label}</b>
                {r.sub && <small>{r.sub}</small>}
              </span>
              <em aria-hidden="true">›</em>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Head({ k, sub, status, tone }: { k: RoomKey; sub: string; status: string; tone: 'ok' | 'off' | 'err' }) {
  const nav = ROOM_NAV.find((r) => r.key === k)!
  return (
    <div className="info-head room-head" style={{ ['--c' as string]: nav.color }}>
      <span className="room-icon">
        <Icon name={nav.icon} size={22} />
      </span>
      <div>
        <small>{sub}</small>
        <h3>{nav.label}</h3>
        <span className={'status ' + tone}>{status}</span>
      </div>
    </div>
  )
}

/** STEP 6: panel detail ruangan (dibuka dari sidebar atau klik lantai ruangan). */
export function RoomInfo({ room }: { room: RoomKey }) {
  const s = useStudio((st) => st)
  const zone = ZONES.find((z) => z.id === room)
  const wsOn = WORKSTATIONS.filter((w) => isScreenOn(s, w.id)).length
  const monitorsOn = wsOn * 2 + (isScreenOn(s, 'control') ? 3 : 0)
  const online = s.systemOnline

  switch (room) {
    case 'overview':
      return (
        <>
          <Head k="overview" sub="NEO AI STUDIO" status={online ? 'Semua sistem normal' : 'Sistem offline'} tone={online ? 'ok' : 'err'} />
          <div className="tiles">
            <Tile label="Ukuran" value={`${BUILDING.width}×${BUILDING.depth}×${BUILDING.height} m`} />
            <Tile label="Luas" value={`${BUILDING.width * BUILDING.depth} m²`} />
            <Tile label="Monitor aktif" value={`${monitorsOn}/15`} tone={monitorsOn ? 'ok' : 'off'} />
            <Tile label="Robot AI" value="5 online" tone="ok" />
          </div>
          <div className="section-title">Ruangan</div>
          <ul className="obj-list">
            {ZONES.map((z) => {
              const nav = ROOM_NAV.find((r) => r.key === z.id)!
              return (
                <li key={z.id}>
                  <button onClick={() => goRoom(z.id)} style={{ ['--c' as string]: z.color }}>
                    <i className="tint" />
                    <span>
                      <b>{nav.label}</b>
                      <small>{z.description}</small>
                    </span>
                    <em aria-hidden="true">›</em>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )
    case 'workspace':
      return (
        <>
          <Head k="workspace" sub={zone!.description} status={`${wsOn}/6 workstation aktif`} tone={wsOn ? 'ok' : 'off'} />
          <div className="tiles">
            <Tile label="Workstation" value="6" />
            <Tile label="Monitor" value={`${wsOn * 2}/12 ON`} tone={wsOn ? 'ok' : 'off'} />
            <Tile label="Sistem" value={online ? 'Online' : 'Offline'} tone={online ? 'ok' : 'err'} />
          </div>
          <ObjectList
            title="Workstation"
            rows={WORKSTATIONS.map((w) => ({ id: w.id, label: w.name, sub: w.role, dot: isScreenOn(s, w.id) ? 'ok' : 'off' }))}
          />
          <div className="info-actions">
            <button className="hud-btn" onClick={() => (setAllMonitors(true), notify('Semua monitor ON'))}>
              Semua monitor ON
            </button>
            <button className="hud-btn" onClick={() => (setAllMonitors(false), notify('Semua monitor OFF'))}>
              Semua OFF
            </button>
          </div>
        </>
      )
    case 'control':
      return (
        <>
          <Head k="control" sub={zone!.description} status={online ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'} tone={online ? 'ok' : 'err'} />
          <div className="tiles">
            <Tile label="AI Core" value={online ? 'Aktif' : 'Mati'} tone={online ? 'ok' : 'err'} />
            <Tile label="Monitor utama" value={isScreenOn(s, 'control') ? '3 ON' : 'OFF'} tone={isScreenOn(s, 'control') ? 'ok' : 'off'} />
            <Tile label="Hologram" value={online ? 'Berputar' : 'Standby'} />
          </div>
          <ObjectList
            title="Objek"
            rows={[
              { id: 'control', label: 'Main AI Control Desk', sub: '3 monitor melengkung · hub kendali' },
              { id: 'chair-control', label: 'Kursi eksekutif', sub: 'Ergonomis · putar 360°' },
            ]}
          />
          <div className="info-actions">
            <button
              className={'hud-btn' + (online ? ' active' : '')}
              onClick={() => {
                studio.set({ systemOnline: !online })
                notify(online ? 'Sistem dimatikan' : 'Sistem dinyalakan · ONLINE')
              }}
            >
              <Icon name="power" size={16} /> {online ? 'Shutdown sistem' : 'Boot sistem'}
            </button>
            <button className="hud-btn active" onClick={() => openPM()}>
              <Icon name="projects" size={16} /> AI Project Manager
            </button>
          </div>
        </>
      )
    case 'gaming':
      return (
        <>
          <Head k="gaming" sub={zone!.description} status={s.tvOn ? 'TV menyala' : 'TV mati'} tone={s.tvOn ? 'ok' : 'off'} />
          <div className="tiles">
            <Tile label="TV 85″" value={s.tvOn ? 'ON' : 'OFF'} tone={s.tvOn ? 'ok' : 'off'} />
            <Tile label="Lampu" value={LOUNGE_LIGHT_INFO[s.loungeLight].label} />
            <Tile label="Controller" value={`${s.controllers.filter(Boolean).length}/2 aktif`} />
          </div>
          <ObjectList
            title="Objek"
            rows={[
              { id: 'sofa', label: 'Sofa L modular', sub: '5 dudukan' },
              { id: 'tv', label: 'TV 85″ & konsol', sub: s.tvOn ? 'Memutar NEO DRIFT' : 'Standby' },
              { id: 'controller-1', label: 'Controller 1', dot: s.controllers[0] ? 'ok' : 'off' },
              { id: 'controller-2', label: 'Controller 2', dot: s.controllers[1] ? 'ok' : 'off' },
              { id: 'lounge-light', label: 'Lampu RGB lounge', sub: LOUNGE_LIGHT_INFO[s.loungeLight].label },
            ]}
          />
          <div className="info-actions">
            <button className={'hud-btn' + (s.tvOn ? ' active' : '')} onClick={() => (studio.set({ tvOn: !s.tvOn }), notify(s.tvOn ? 'TV 85″ dimatikan' : 'TV 85″ menyala'))}>
              {s.tvOn ? 'Matikan TV' : 'Nyalakan TV'}
            </button>
          </div>
        </>
      )
    case 'robot':
      return (
        <>
          <Head k="robot" sub={zone!.description} status="5 robot online" tone="ok" />
          <ObjectList title="Karakter" rows={ROBOTS.map((r) => ({ id: robotSelectId(r.id), label: `${r.name} · ${r.code}`, sub: r.role, color: r.color }))} />
          <div className="info-actions">
            <button
              className="hud-btn active"
              onClick={() => {
                ROBOTS.forEach((r) => reactRobot(robotSelectId(r.id)))
                notify('Semua robot menyapa!')
              }}
            >
              Sapa semua robot
            </button>
          </div>
        </>
      )
    case 'relax': {
      const c = s.coffee
      return (
        <>
          <Head k="relax" sub={zone!.description} status={RELAX_LIGHT_INFO[s.relaxLight].label} tone="ok" />
          <div className="tiles">
            <Tile label="Mesin kopi" value={c.status === 'brewing' ? 'Menyeduh…' : c.status === 'ready' ? 'Siap ☕' : 'Siaga'} tone={c.status === 'brewing' ? 'off' : 'ok'} />
            <Tile label="Cangkir" value={c.cups} />
            <Tile label="Lampu" value={RELAX_LIGHT_INFO[s.relaxLight].label} />
          </div>
          <ObjectList
            title="Objek"
            rows={[
              { id: 'chair-relax-1', label: 'Kursi santai 1', sub: 'Menghadap jendela kota' },
              { id: 'chair-relax-2', label: 'Kursi santai 2', sub: 'Menghadap jendela kota' },
              { id: 'coffee', label: 'Mesin kopi', sub: c.drink },
              { id: 'relax-light', label: 'Lampu hangat', sub: RELAX_LIGHT_INFO[s.relaxLight].label },
            ]}
          />
          <div className="info-actions">
            <button className="hud-btn active" disabled={c.status === 'brewing'} onClick={() => (brewCoffee(), notify(`Menyeduh ${c.drink}…`))}>
              Seduh {c.drink}
            </button>
          </div>
        </>
      )
    }
  }
}
