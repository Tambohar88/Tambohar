import { ROBOTS, robotSelectId, WORK_SPOTS, type RobotId } from '../../config/robots'
import { cameraCommands, studio } from '../../state/store'
import { openPM, usePM } from '../../pm/pmStore'
import { ROBOT_LIVE, useRobotWork } from '../robots/common'

/**
 * Robot bekerja di kantor: daftar robot yang sedang mengerjakan / menunggu tugas dari Project Manager.
 * Ketuk robot → kamera menuju robot itu; "Buka" → tugasnya di Project Manager.
 */
export function WorkDock() {
  const work = useRobotWork()
  const pmOpen = usePM((s) => s.open)
  const list = ROBOTS.filter((r) => work[r.id])
  if (pmOpen || !list.length) return null
  const look = (id: RobotId) => {
    const sid = robotSelectId(id)
    const p = ROBOT_LIVE[sid]?.pos
    studio.set({ selected: sid })
    // robot yang bekerja berjalan ke meja kerjanya → kamera menuju meja itu
    if (work[id]?.state === 'working') cameraCommands.focusPoint(WORK_SPOTS[id].x, WORK_SPOTS[id].z - 0.6, 3.6)
    else cameraCommands.focusPoint(p ? p.x : 6, p ? p.z : -3.5, 2.6)
  }
  return (
    <div className="work-dock hide-immersive" role="status" aria-label="Robot yang sedang bekerja" data-work-dock>
      {list.map((r) => {
        const w = work[r.id]!
        return (
          <div key={r.id} className={'work-item ' + w.state} style={{ ['--rc' as string]: w.state === 'working' ? r.color : '#ffb03c' }} data-work={r.id} data-work-state={w.state}>
            <button className="work-look" onClick={() => look(r.id)} aria-label={`Lihat ${r.name} bekerja`}>
              <i className="work-dot" />
              <span>
                <b>{r.name}</b> {w.text}
                {w.count > 1 ? ` (+${w.count - 1})` : ''}
                <small>{w.detail}</small>
              </span>
            </button>
            <button className="work-open" onClick={() => openPM(w.projectId ?? undefined)} data-work-open={r.id}>Buka</button>
          </div>
        )
      })}
    </div>
  )
}
