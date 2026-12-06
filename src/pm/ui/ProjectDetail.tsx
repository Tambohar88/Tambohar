import { useEffect, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { contentType, formatDuration, platformLabel, progressOf, STATUS_META } from '../catalog'
import { deptById } from '../departments'
import { completeProject, deleteProject, goDashboard, notify, pm, reopenProject, usePM } from '../pmStore'
import type { DeptId, HistoryType } from '../types'
import { Progress, StatusBadge } from './common'
import { TaskCard } from './TaskCard'

const H_ICON: Record<HistoryType, string> = {
  created: 'plus', edited: 'edit', run: 'play', result: 'spark', manual: 'edit', revision: 'revise', approved: 'check', reopened: 'history', completed: 'check', error: 'close', restored: 'history', research: 'search', production: 'film', social: 'send',
}

export function ProjectDetail({ id }: { id: string }) {
  const p = usePM((s) => s.projects.find((x) => x.id === id) ?? null)
  const results = usePM((s) => s.results)
  const [tab, setTab] = useState<'tasks' | 'history'>('tasks')
  const [openDept, setOpenDept] = useState<DeptId | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  // buka otomatis tugas pertama yang belum disetujui
  useEffect(() => {
    if (p && openDept === null) setOpenDept(p.tasks.find((t) => t.status !== 'approved')?.dept ?? p.tasks[0]?.dept ?? null)
  }, [p, openDept])
  // permintaan membuka tugas tertentu (mis. Studio Video setelah Kartun 3D Otomatis dengan rekaman sendiri)
  const focus = usePM((s) => s.focusDept)
  const prodJobs = usePM((s) => s.production)
  useEffect(() => {
    if (!p || !focus || !p.tasks.some((t) => t.dept === focus)) return
    pm.set({ focusDept: null })
    setOpenDept(focus)
    setTimeout(() => document.querySelector(`[data-task="${focus}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
  }, [p, focus])
  if (!p) return <div className="pm-empty">Proyek tidak ditemukan (mungkin sudah dihapus).</div>

  const isVideo = contentType(p.contentType).media === 'video' && p.tasks.some((t) => t.dept === 'editing')
  const vjobs = prodJobs.filter((j) => j.projectId === p.id && j.kind === 'video')
  const noVideo = isVideo && !vjobs.length
  const prog = progressOf(p)
  const allApproved = p.tasks.length > 0 && p.tasks.every((t) => t.status === 'approved')
  const run = (fn: () => Promise<unknown>) => fn().catch((e) => notify((e as Error).message, 'err'))

  return (
    <div className="pm-detail">
      <div className="pm-detail-head">
        <button className="pm-icon-btn" onClick={goDashboard} aria-label="Kembali ke dashboard">
          <Icon name="back" size={18} />
        </button>
        <div className="pm-detail-title">
          <h3>{p.name}</h3>
          <div className="pm-card-meta">
            {contentType(p.contentType).label}
            {p.durationSec ? ' · ' + formatDuration(p.durationSec) : ''} · {p.platforms.map(platformLabel).join(', ')}
          </div>
        </div>
        <StatusBadge status={p.status} />
      </div>

      <div className="pm-card-prog big">
        <Progress value={prog} color={STATUS_META[p.status].color} />
        <span>{prog}%</span>
      </div>
      {p.brief && <p className="pm-brief">{p.brief}</p>}
      {noVideo && (
        <div className="pm-error warn" data-no-video>
          <span><b>Video belum dirender.</b> Menyetujui tugas tidak membuat video – buka <b>Editing & Produksi</b> lalu tekan <b>Render</b>, kemudian minta Claude merendernya.</span>
          <button className="pm-btn sm primary" onClick={() => (setTab('tasks'), setOpenDept('editing'), setTimeout(() => document.querySelector('[data-render-video]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400))} data-go-render>
            Ke tombol Render
          </button>
        </div>
      )}

      <div className="pm-detail-actions">
        {p.completedAt ? (
          <button className="pm-btn" onClick={() => run(() => reopenProject(p.id))}>Buka kembali proyek</button>
        ) : (
          <button className="pm-btn ok" disabled={!allApproved} onClick={() => run(() => completeProject(p.id))} title={allApproved ? '' : 'Semua tugas harus Approved dulu'}>
            <Icon name="check" size={14} /> Tandai Completed
          </button>
        )}
        <button className="pm-btn" onClick={() => pm.set({ view: 'edit' })} disabled={!!p.completedAt}>
          <Icon name="edit" size={14} /> Ubah
        </button>
        {confirmDel ? (
          <span className="pm-confirm">
            Hapus permanen?
            <button className="pm-btn danger sm" onClick={() => run(() => deleteProject(p.id))}>Ya, hapus</button>
            <button className="pm-btn sm" onClick={() => setConfirmDel(false)}>Batal</button>
          </span>
        ) : (
          <button className="pm-btn ghost" onClick={() => setConfirmDel(true)}>
            <Icon name="trash" size={14} /> Hapus
          </button>
        )}
      </div>

      <div className="pm-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'tasks'} className={tab === 'tasks' ? 'on' : ''} onClick={() => setTab('tasks')}>
          Tugas departemen ({p.tasks.filter((t) => t.status === 'approved').length}/{p.tasks.length})
        </button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
          Riwayat ({p.history.length})
        </button>
      </div>

      {tab === 'tasks' ? (
        <div className="pm-tasks">
          {p.tasks.map((t) => (
            <TaskCard key={t.dept} project={p} task={t} doc={results[t.dept]} open={openDept === t.dept} onToggle={() => setOpenDept(openDept === t.dept ? ('' as DeptId) : t.dept)} results={results} onOpenDept={(d) => (setOpenDept(d), setTimeout(() => document.querySelector(`[data-task="${d}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60))} />
          ))}
        </div>
      ) : (
        <ol className="pm-history">
          {[...p.history].reverse().map((h, i) => (
            <li key={h.at + ':' + i} data-type={h.type} style={h.dept ? { ['--c' as string]: deptById(h.dept).color } : undefined}>
              <span className="pm-h-ico"><Icon name={H_ICON[h.type] ?? 'history'} size={14} /></span>
              <div>
                <b>{h.text}</b>
                <small>{new Date(h.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}{h.dept ? ' · ' + deptById(h.dept).name : ''}</small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
