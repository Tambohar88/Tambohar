import { ROBOTS, robotSelectId } from '../../config/robots'
import { cameraCommands, studio } from '../../state/store'
import { ROBOT_LIVE, useRobotWork } from '../../components/robots/common'
import { useEffect } from 'react'
import { Icon } from '../../components/ui/icons'
import { closePM, connectPM, pm, usePM } from '../pmStore'
import { ProviderPill, useAIStatus } from './common'
import { Dashboard } from './Dashboard'
import { ProjectDetail } from './ProjectDetail'
import { ProjectForm } from './ProjectForm'
import '../pm.css'

/**
 * STEP 7 – AI Project Manager: pusat pengelolaan pekerjaan.
 * Tampil sebagai ruang kerja di atas kantor 3D (rendering 3D dijeda selama terbuka → hemat baterai/GPU).
 */
export function ProjectManager() {
  const open = usePM((s) => s.open)
  const view = usePM((s) => s.view)
  const activeId = usePM((s) => s.activeId)
  const repo = usePM((s) => s.repo)
  const writes = usePM((s) => s.pendingWrites)
  const notice = usePM((s) => s.notice)
  const ai = useAIStatus()

  // hubungkan ke backend saat aplikasi dimuat (data siap sebelum panel dibuka)
  useEffect(() => {
    connectPM()
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (e.key === 'Escape' && !(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) closePM()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => pm.get().notice === notice && pm.set({ notice: null }), 3200)
    return () => window.clearTimeout(t)
  }, [notice])

  if (!open) return null
  return (
    <div className="pm" role="dialog" aria-modal="true" aria-label="AI Project Manager">
      <header className="pm-head">
        <span className="pm-logo"><Icon name="projects" size={20} /></span>
        <div className="pm-title">
          <b>AI Project Manager</b>
          <small>Pusat pengelolaan seluruh pekerjaan studio</small>
        </div>
        <div className="pm-head-status">
          <span className={'pm-pill ' + (repo ? (repo.kind === 'local' ? 'warn' : 'ok') : 'warn')} title={repo?.detail} data-repo={repo?.kind ?? 'connecting'}>
            <Icon name="cloud" size={14} />
            {repo ? (writes ? 'Menyimpan…' : repo.kind === 'cloud' ? 'Tersimpan di cloud' : repo.kind === 'http' ? 'Tersimpan di server' : 'Lokal') : 'Menghubungkan…'}
          </span>
          <ProviderPill status={ai} prefix="Claude" />
        </div>
        <button className="pm-icon-btn" onClick={closePM} aria-label="Tutup Project Manager">
          <Icon name="close" size={18} />
        </button>
      </header>
      <OfficeBar />
      <div className="pm-body">
        {view === 'dashboard' && <Dashboard />}
        {view === 'create' && <ProjectForm />}
        {view === 'edit' && activeId && <ProjectForm editId={activeId} />}
        {view === 'project' && activeId && <ProjectDetail id={activeId} />}
      </div>
      {notice && (
        <div className={'pm-toast ' + notice.kind} role="status" key={notice.at}>
          {notice.text}
        </div>
      )}
    </div>
  )
}

/** robot yang sedang mengerjakan tugas → bisa dilihat langsung di kantor 3D */
function OfficeBar() {
  const work = useRobotWork()
  const list = ROBOTS.filter((r) => work[r.id]?.state === 'working')
  if (!list.length) return null
  const see = () => {
    const sid = robotSelectId(list[0].id)
    closePM()
    studio.set({ selected: sid })
    window.setTimeout(() => {
      const p = ROBOT_LIVE[sid]?.pos
      cameraCommands.focusPoint(p ? p.x : 6, p ? p.z : -3.5, 3.2)
    }, 60)
  }
  return (
    <div className="pm-office" data-office-bar>
      <i className="work-dot" style={{ ['--rc' as string]: list[0].color }} />
      <span>
        {list.map((r) => (
          <b key={r.id} style={{ color: r.color }}>{r.name} · {work[r.id]!.text}</b>
        ))}
        <small>Robot sedang bekerja di kantor – Anda boleh menutup panel ini, pekerjaan tetap berjalan.</small>
      </span>
      <button className="pm-btn sm" onClick={see} data-see-office>Lihat di kantor</button>
    </div>
  )
}
