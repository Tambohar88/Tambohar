import { useEffect, useState } from 'react'
import { CONTROL_DESK, WORKSTATIONS } from '../../config/workstations'
import { loungeInfoFor } from './LoungeInfo'
import { RobotCard } from './RobotCard'
import { ChairInfo } from './ChairInfo'
import { RoomInfo } from './RoomInfo'
import { Icon } from './icons'
import { ROOM_NAV, roomId, roomOf, type RoomKey } from './rooms'
import { cameraCommands, isScreenOn, setAllMonitors, setMonitor, studio, useStudio } from '../../state/store'
import { pm } from '../../pm/pmStore'

/** Angka beban yang bergerak halus (simulasi telemetri). */
function useLiveLoad(seed: number, base: number) {
  const [v, setV] = useState(base)
  useEffect(() => {
    const id = window.setInterval(() => {
      setV((p) => Math.max(5, Math.min(99, p + (Math.random() - 0.5) * 12 + (base - p) * 0.2)))
    }, 1000 + seed * 37)
    return () => window.clearInterval(id)
  }, [seed, base])
  return Math.round(v)
}

function Meter({ label, value, on }: { label: string; value: number; on: boolean }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <div className="bar">
        <i style={{ width: (on ? value : 0) + '%' }} />
      </div>
      <b>{on ? value + '%' : '—'}</b>
    </div>
  )
}

function WorkstationInfo({ id }: { id: string }) {
  const def = WORKSTATIONS.find((w) => w.id === id)!
  const idx = WORKSTATIONS.indexOf(def)
  const on = useStudio((s) => isScreenOn(s, id))
  const power = useStudio((s) => s.monitors[id])
  const online = useStudio((s) => s.systemOnline)
  const cpu = useLiveLoad(idx, 40 + idx * 7)
  const gpu = useLiveLoad(idx + 9, 55 + idx * 5)
  return (
    <>
      <div className="info-head">
        <small>Workstation {idx + 1} / 6</small>
        <h3>{def.name}</h3>
        <span className={'status ' + (on ? 'ok' : 'off')}>{on ? 'Aktif' : !online ? 'Sistem offline' : 'Monitor mati'}</span>
      </div>
      <dl>
        <dt>Peran</dt>
        <dd>{def.role}</dd>
        <dt>Tugas</dt>
        <dd>{def.task}</dd>
        <dt>CPU</dt>
        <dd>{def.specs.cpu}</dd>
        <dt>GPU</dt>
        <dd>{def.specs.gpu}</dd>
        <dt>RAM</dt>
        <dd>{def.specs.ram}</dd>
        <dt>Storage</dt>
        <dd>{def.specs.storage}</dd>
        <dt>Monitor</dt>
        <dd>2 × 27″ · {power ? 'ON' : 'OFF'}</dd>
      </dl>
      <Meter label="CPU" value={cpu} on={on} />
      <Meter label="GPU" value={gpu} on={on} />
      <div className="info-actions">
        <button className={'hud-btn' + (power ? ' active' : '')} onClick={() => setMonitor(id, !power)}>
          {power ? 'Matikan monitor' : 'Nyalakan monitor'}
        </button>
        <button className="hud-btn" onClick={() => cameraCommands.focusPoint(def.position[0], def.position[2], 3.2)}>
          Fokus
        </button>
      </div>
      <small className="note">Data workstation adalah contoh simulasi.</small>
    </>
  )
}

function ControlInfo() {
  const s = useStudio((st) => st)
  const active = WORKSTATIONS.filter((w) => isScreenOn(s, w.id)).length
  return (
    <>
      <div className="info-head">
        <small>Pusat kontrol</small>
        <h3>Main AI Control Desk</h3>
        <span className={'status ' + (s.systemOnline ? 'ok' : 'err')}>{s.systemOnline ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}</span>
      </div>
      <p className="lead">
        {active}/6 workstation aktif · 3 monitor utama {s.monitors.control && s.systemOnline ? 'menyala' : 'mati'}
      </p>
      <ul className="ws-list">
        {WORKSTATIONS.map((w) => {
          const on = isScreenOn(s, w.id)
          return (
            <li key={w.id}>
              <button className="ws-name" onClick={() => studio.set({ selected: w.id })}>
                <i className={on ? 'ok' : 'off'} />
                {w.name}
              </button>
              <button className={'mini' + (s.monitors[w.id] ? ' active' : '')} onClick={() => setMonitor(w.id, !s.monitors[w.id])}>
                {s.monitors[w.id] ? 'ON' : 'OFF'}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="info-actions">
        <button className="hud-btn" onClick={() => setAllMonitors(true)}>
          Semua ON
        </button>
        <button className="hud-btn" onClick={() => setAllMonitors(false)}>
          Semua OFF
        </button>
        <button
          className={'hud-btn' + (s.systemOnline ? ' active' : '')}
          onClick={() => studio.set({ systemOnline: !s.systemOnline })}
        >
          {s.systemOnline ? 'Shutdown sistem' : 'Boot sistem'}
        </button>
        <button className="hud-btn" onClick={() => cameraCommands.focusPoint(CONTROL_DESK.center[0], -3.7, 4.6)}>
          Fokus
        </button>
      </div>
    </>
  )
}

/** STEP 6: panel detail – objek & ruangan. Desktop/tablet: panel kanan; iPhone: bottom sheet (bisa dibesarkan). */
export function InfoPanel() {
  const selected = useStudio((s) => s.selected)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !studio.get().settingsOpen && !pm.get().open && studio.set({ selected: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => setExpanded(false), [selected])
  if (!selected) return null
  const room = roomOf(selected)
  const isRoom = selected.startsWith('room-')
  const content = isRoom ? (
    <RoomInfo room={selected.slice(5) as RoomKey} />
  ) : selected === 'control' ? (
    <ControlInfo />
  ) : selected.startsWith('ws-') ? (
    <WorkstationInfo id={selected} />
  ) : selected.startsWith('robot-') ? (
    <RobotCard id={selected} />
  ) : selected.startsWith('chair-') ? (
    <ChairInfo id={selected} />
  ) : (
    loungeInfoFor(selected)
  )
  const roomNav = room && !isRoom ? ROOM_NAV.find((r) => r.key === room) : null
  return (
    <aside className={'info-panel hide-immersive' + (expanded ? ' expanded' : '')} key={selected} aria-label="Panel detail">
      <button className="sheet-handle" onClick={() => setExpanded((e) => !e)} aria-label={expanded ? 'Perkecil panel' : 'Perbesar panel'}>
        <i />
      </button>
      <div className="panel-top">
        {roomNav ? (
          <button className="crumb" onClick={() => studio.set({ selected: roomId(roomNav.key) })} style={{ ['--c' as string]: roomNav.color }}>
            <Icon name="back" size={16} /> {roomNav.label}
          </button>
        ) : (
          <span className="crumb-label">{isRoom ? 'Detail ruangan' : 'Detail objek'}</span>
        )}
        <button className="info-close" aria-label="Tutup panel" onClick={() => studio.set({ selected: null })}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="panel-body">{content}</div>
    </aside>
  )
}
