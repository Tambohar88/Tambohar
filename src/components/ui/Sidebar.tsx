import { cameraCommands, studio, useStudio } from '../../state/store'
import { Icon } from './icons'
import { ROOM_NAV, roomId, roomOf, type RoomKey } from './rooms'

/** Buka panel ruangan + pindahkan kamera dengan transisi halus. */
export function goRoom(key: RoomKey) {
  studio.set({ selected: roomId(key) })
  if (key === 'overview') cameraCommands.overview()
  else cameraCommands.focusZone(key)
}

/**
 * STEP 6: navigasi utama. Desktop = sidebar kiri (bisa diciutkan), tablet = rail ikon,
 * iPhone = tab bar bawah (target sentuh ≥ 48 px, aman untuk home indicator).
 */
export function Sidebar() {
  const selected = useStudio((s) => s.selected)
  const activeZone = useStudio((s) => s.activeZone)
  const collapsed = useStudio((s) => s.sidebarCollapsed)
  const current: RoomKey = roomOf(selected) ?? activeZone ?? 'overview'
  return (
    <nav className={'dash-sidebar hide-immersive' + (collapsed ? ' collapsed' : '')} aria-label="Navigasi ruangan">
      <div className="side-title">Navigasi</div>
      <ul>
        {ROOM_NAV.map((r) => (
          <li key={r.key}>
            <button
              className={'side-item' + (current === r.key ? ' active' : '')}
              style={{ ['--c' as string]: r.color }}
              onClick={() => goRoom(r.key)}
              onPointerEnter={() => r.key !== 'overview' && studio.set({ hoveredZone: r.key })}
              onPointerLeave={() => studio.set({ hoveredZone: null })}
              aria-current={current === r.key ? 'page' : undefined}
              title={r.label}
            >
              <span className="side-icon">
                <Icon name={r.icon} />
              </span>
              <span className="side-label">{r.label}</span>
              <span className="side-short">{r.short}</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        className="side-collapse"
        onClick={() => studio.set({ sidebarCollapsed: !collapsed })}
        aria-label={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
        title={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
      >
        <Icon name={collapsed ? 'expand' : 'collapse'} size={18} />
      </button>
    </nav>
  )
}
