import { KilatCard } from './KilatCard'
import { Icon } from '../../components/ui/icons'
import { contentType, formatDuration, platformLabel, progressOf, STATUS_META, STATUS_ORDER, timeAgo, TASK_META } from '../catalog'
import { deptById } from '../departments'
import { openProject, pm, usePM } from '../pmStore'
import type { Project, ProjectStatus } from '../types'
import { Progress, StatusBadge } from './common'
import { Integrations } from './Integrations'
import { Research } from './Research'
import { Production } from './Production'
import { Publishing } from './Publishing'

function ProjectCard({ p }: { p: Project }) {
  const prog = progressOf(p)
  const ct = contentType(p.contentType)
  return (
    <button className="pm-card" onClick={() => openProject(p.id)} data-project={p.id}>
      <div className="pm-card-top">
        <b className="pm-card-name">{p.name}</b>
        <StatusBadge status={p.status} />
      </div>
      <div className="pm-card-meta">
        {ct.label}
        {p.durationSec ? ' · ' + formatDuration(p.durationSec) : ''} · {p.platforms.map(platformLabel).join(', ')}
      </div>
      <div className="pm-card-prog">
        <Progress value={prog} color={STATUS_META[p.status].color} />
        <span>{prog}%</span>
      </div>
      <div className="pm-card-foot">
        <span className="pm-dots" aria-label="Status departemen">
          {p.tasks.map((t) => (
            <i key={t.dept} title={deptById(t.dept).name + ': ' + TASK_META[t.status].label} style={{ background: TASK_META[t.status].color }} />
          ))}
        </span>
        <span className="pm-muted">{timeAgo(p.updatedAt)}</span>
      </div>
    </button>
  )
}

export function Dashboard() {
  const projects = usePM((s) => s.projects)
  const filter = usePM((s) => s.filter)
  const query = usePM((s) => s.query)
  const tab = usePM((s) => s.tab)
  const repoState = usePM((s) => s.repoState)
  const repoError = usePM((s) => s.repoError)
  const waiting = usePM((s) => s.research.filter((r) => r.status === 'queued' || r.status === 'running').length)
  const prodWaiting = usePM((s) => s.production.filter((j) => j.status === 'queued' || j.status === 'running').length)
  const postWaiting = usePM((s) => s.posts.filter((x) => x.status === 'pending' || x.status === 'revise').length)
  const counts = Object.fromEntries(STATUS_ORDER.map((k) => [k, projects.filter((p) => p.status === k).length])) as Record<ProjectStatus, number>
  const q = query.trim().toLowerCase()
  const list = projects.filter((p) => (filter === 'all' || p.status === filter) && (!q || p.name.toLowerCase().includes(q) || p.brief.toLowerCase().includes(q)))

  return (
    <div className="pm-dash">
      <div className="pm-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'projects'} className={tab === 'projects' ? 'on' : ''} onClick={() => pm.set({ tab: 'projects' })}>
          <Icon name="projects" size={16} /> Proyek
        </button>
        <button role="tab" aria-selected={tab === 'research'} className={tab === 'research' ? 'on' : ''} onClick={() => pm.set({ tab: 'research', researchView: { mode: 'list' } })} data-tab="research">
          <Icon name="search" size={16} /> Riset{waiting ? <span className="side-count">{waiting}</span> : null}
        </button>
        <button role="tab" aria-selected={tab === 'production'} className={tab === 'production' ? 'on' : ''} onClick={() => pm.set({ tab: 'production', prodView: {} })} data-tab="production">
          <Icon name="film" size={16} /> Produksi{prodWaiting ? <span className="side-count">{prodWaiting}</span> : null}
        </button>
        <button role="tab" aria-selected={tab === 'publish'} className={tab === 'publish' ? 'on' : ''} onClick={() => pm.set({ tab: 'publish', postView: { mode: 'queue' } })} data-tab="publish">
          <Icon name="send" size={16} /> Publikasi{postWaiting ? <span className="side-count">{postWaiting}</span> : null}
        </button>
        <button role="tab" aria-selected={tab === 'integrations'} className={tab === 'integrations' ? 'on' : ''} onClick={() => pm.set({ tab: 'integrations' })}>
          <Icon name="link" size={16} /> Departemen & API
        </button>
      </div>

      {tab === 'integrations' ? (
        <Integrations />
      ) : tab === 'research' ? (
        <Research />
      ) : tab === 'production' ? (
        <Production />
      ) : tab === 'publish' ? (
        <Publishing />
      ) : (
        <>
          <KilatCard />
          <div className="pm-stats">
            <button className={'pm-stat' + (filter === 'all' ? ' on' : '')} style={{ ['--c' as string]: '#e9edf7' }} onClick={() => pm.set({ filter: 'all' })}>
              <span>Semua</span>
              <b>{projects.length}</b>
            </button>
            {STATUS_ORDER.map((k) => (
              <button key={k} className={'pm-stat' + (filter === k ? ' on' : '')} style={{ ['--c' as string]: STATUS_META[k].color }} onClick={() => pm.set({ filter: filter === k ? 'all' : k })} data-stat={k}>
                <span>{STATUS_META[k].label}</span>
                <b>{counts[k]}</b>
              </button>
            ))}
          </div>

          <div className="pm-toolbar">
            <label className="pm-search">
              <Icon name="search" size={16} />
              <input value={query} onChange={(e) => pm.set({ query: e.target.value })} placeholder="Cari proyek…" aria-label="Cari proyek" />
            </label>
            <button className="pm-btn primary" onClick={() => pm.set({ view: 'create' })} disabled={repoState === 'connecting' || repoState === 'error'}>
              <Icon name="plus" size={16} /> Proyek Baru
            </button>
          </div>

          {repoState === 'connecting' && <div className="pm-empty">Menghubungkan ke database…</div>}
          {repoState === 'slow' && <div className="pm-empty warn">Database belum merespons. Periksa koneksi internet; data akan muncul otomatis saat tersambung.</div>}
          {repoState === 'error' && <div className="pm-empty err">{repoError}</div>}
          {repoState === 'ready' && list.length === 0 && (
            <div className="pm-empty">
              {projects.length === 0 ? (
                <>
                  <b>Belum ada proyek.</b>
                  <span>Buat proyek pertama: tentukan jenis konten, platform & durasi, lalu bagikan tugas ke departemen.</span>
                </>
              ) : (
                'Tidak ada proyek yang cocok dengan filter.'
              )}
            </div>
          )}
          <div className="pm-grid">
            {list.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
