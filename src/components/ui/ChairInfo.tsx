import { WORKSTATIONS } from '../../config/workstations'
import { RELAX } from '../../config/lounge'
import { CONTROL_DESK } from '../../config/workstations'
import { cameraCommands, isScreenOn, studio, useStudio } from '../../state/store'

interface ChairData {
  title: string
  kind: string
  material: string
  features: string[]
  ergonomi: number
  kenyamanan: number
  pos: [number, number]
  link?: { id: string; label: string }
}

function chairData(id: string): ChairData | null {
  if (id === 'chair-control') {
    return {
      title: 'Kursi Eksekutif Control Desk',
      kind: 'Kursi eksekutif ergonomis',
      material: 'Kulit sintetis putih · rangka karbon',
      features: ['Sandaran tinggi + headrest', 'Lumbar support adaptif', 'List neon cyan di bawah dudukan', 'Putar 360° menghadap 3 monitor'],
      ergonomi: 96,
      kenyamanan: 92,
      pos: [CONTROL_DESK.center[0], CONTROL_DESK.center[2]],
      link: { id: 'control', label: 'Buka Control Desk' },
    }
  }
  const ws = id.match(/^chair-(ws-\d)$/)
  if (ws) {
    const def = WORKSTATIONS.find((w) => w.id === ws[1])!
    return {
      title: `Kursi Gaming · ${def.name}`,
      kind: 'Kursi gaming ergonomis',
      material: 'Kulit sintetis hitam · aksen neon',
      features: ['Sandaran rebah 90°–155°', 'Bantal leher & lumbar', 'Sandaran lengan 4D', 'Roda senyap 5 kaki'],
      ergonomi: 88,
      kenyamanan: 85,
      pos: [def.position[0], def.position[2]],
      link: { id: def.id, label: 'Buka workstation' },
    }
  }
  const rc = id.match(/^chair-relax-(\d)$/)
  if (rc) {
    const c = RELAX.chairs[Number(rc[1]) - 1]
    return {
      title: `Kursi Santai ${rc[1]}`,
      kind: 'Lounge chair',
      material: 'Kain lembut · kaki kayu walnut',
      features: ['Sandaran miring santai', 'Bantal ' + (rc[1] === '1' ? 'biru' : 'ungu'), 'Menghadap jendela kota', 'Dekat meja kopi & lampu baca'],
      ergonomi: 74,
      kenyamanan: 95,
      pos: [c.x, c.z],
    }
  }
  return null
}

/** STEP 5: panel info kursi (workstation, control desk, relaxing corner). */
export function ChairInfo({ id }: { id: string }) {
  const d = chairData(id)
  const wsOn = useStudio((s) => (d?.link && d.link.id !== 'control' ? isScreenOn(s, d.link.id) : s.systemOnline))
  if (!d) return null
  return (
    <>
      <div className="info-head">
        <small>Kursi · {d.kind}</small>
        <h3>{d.title}</h3>
        <span className={'status ' + (d.link ? (wsOn ? 'ok' : 'off') : 'ok')}>{d.link ? (wsOn ? 'Stasiun aktif' : 'Stasiun standby') : 'Tersedia'}</span>
      </div>
      <dl>
        <dt>Material</dt>
        <dd>{d.material}</dd>
      </dl>
      <ul className="abilities">
        {d.features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {[
        ['Ergonomi', d.ergonomi],
        ['Nyaman', d.kenyamanan],
      ].map(([k, v]) => (
        <div className="meter" key={k}>
          <span>{k}</span>
          <div className="bar">
            <i style={{ width: v + '%' }} />
          </div>
          <b>{v}</b>
        </div>
      ))}
      <div className="info-actions">
        {d.link && (
          <button className="hud-btn" onClick={() => studio.set({ selected: d.link!.id })}>
            {d.link.label}
          </button>
        )}
        <button className="hud-btn" onClick={() => cameraCommands.focusPoint(d.pos[0], d.pos[1], 2.8)}>
          Fokus
        </button>
      </div>
    </>
  )
}
