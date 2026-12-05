import { useEffect, useState, type CSSProperties } from 'react'
import { ROBOTS, robotSelectId } from '../../config/robots'
import { cameraCommands, reactRobot, studio } from '../../state/store'
import { ROBOT_LIVE } from '../robots/common'
import { DEPARTMENTS } from '../../pm/departments'
import { openPM } from '../../pm/pmStore'

const STAT_LABEL = { energi: 'Energi', kecerdasan: 'Kecerdasan', kecepatan: 'Kecepatan', empati: 'Empati' } as const

/** Kartu informasi robot (STEP 4). */
export function RobotCard({ id }: { id: string }) {
  const idx = ROBOTS.findIndex((r) => robotSelectId(r.id) === id)
  const def = ROBOTS[idx]
  const [status, setStatus] = useState('…')
  const [said, setSaid] = useState(false)
  useEffect(() => {
    const tick = () => {
      const w = ROBOT_LIVE[id]?.work
      setStatus(w ? w.text : ROBOT_LIVE[id]?.status ?? 'Idle')
    }
    tick()
    const t = window.setInterval(tick, 400)
    return () => window.clearInterval(t)
  }, [id])
  if (!def) return null
  const depts = DEPARTMENTS.filter((d) => d.robot === def.id)
  const go = (d: number) => studio.set({ selected: robotSelectId(ROBOTS[(idx + d + ROBOTS.length) % ROBOTS.length].id) })
  const focus = () => {
    const p = ROBOT_LIVE[id]?.pos
    cameraCommands.focusPoint(p ? p.x : 6, p ? p.z : -3.5, 2.6)
  }
  return (
    <div className="robot-card" style={{ '--rc': def.color, '--ra': def.accent } as CSSProperties}>
      <div className="info-head">
        <small>
          Robot AI {idx + 1} / 5 · {def.code}
        </small>
        <h3>{def.name}</h3>
        <span className="status ok">{status}</span>
      </div>
      <p className="lead">{def.role}</p>
      <dl>
        <dt>Bentuk</dt>
        <dd>{def.shape}</dd>
        <dt>Tinggi</dt>
        <dd>{def.height}</dd>
        <dt>Sifat</dt>
        <dd className="chips">
          {def.personality.map((p) => (
            <i key={p}>{p}</i>
          ))}
        </dd>
      </dl>
      {depts.length > 0 && (
        <button className="robot-depts" onClick={() => openPM(ROBOT_LIVE[id]?.work?.projectId ?? undefined)}>
          <span>Departemen (AI Project Manager)</span>
          <b>{depts.map((d) => d.name).join(' · ')}</b>
        </button>
      )}
      <ul className="abilities">
        {def.abilities.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      {(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => (
        <div className="meter robot-meter" key={k}>
          <span>{STAT_LABEL[k]}</span>
          <div className="bar">
            <i style={{ width: def.stats[k] + '%' }} />
          </div>
          <b>{def.stats[k]}</b>
        </div>
      ))}
      <blockquote className={said ? 'said' : ''}>“{def.quote}”</blockquote>
      <div className="info-actions">
        <button
          className="hud-btn active"
          onClick={() => {
            reactRobot(id)
            setSaid(true)
            window.setTimeout(() => setSaid(false), 1500)
          }}
        >
          Sapa
        </button>
        <button className="hud-btn" onClick={focus}>
          Fokus
        </button>
        <button className="hud-btn" aria-label="Robot sebelumnya" onClick={() => go(-1)}>
          ‹
        </button>
        <button className="hud-btn" aria-label="Robot berikutnya" onClick={() => go(1)}>
          ›
        </button>
      </div>
    </div>
  )
}
