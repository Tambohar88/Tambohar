import { useEffect, useMemo, useState } from 'react'
import { ROBOTS } from '../../config/robots'
import { Icon } from '../../components/ui/icons'
import { MEDIA_INTEGRATIONS, mediaStatus } from '../ai/integrations'
import { deptById } from '../departments'
import { openResearch, approve, notify, reopenTask, restoreVersion, runDept, saveManual, stopDept, usePM } from '../pmStore'
import type { DeptId, Project, ResultDoc, Task } from '../types'
import { aiUsable, ProviderPill, TaskBadge, useAIStatus } from './common'
import { RESEARCH_STATUS } from '../research/catalog'
import { isScriptProject } from '../script/catalog'
import { ScriptStudio } from './ScriptStudio'
import { VisualStudio } from './VisualStudio'
import { isVisualProject } from '../visual/catalog'
import { AudioStudio } from './AudioStudio'
import { VideoStudio } from './VideoStudio'
import { JobPanel } from './ProdShared'
import { SocialStudio } from './SocialStudio'
import { isSocialProject } from '../social/catalog'

/** file hasil render yang ditautkan ke versi (STEP 11) */
function LinkedJob({ id }: { id: string }) {
  const j = usePM((s) => s.production.find((x) => x.id === id))
  if (!j) return <div className="pm-empty sm">Pekerjaan render tidak ditemukan (mungkin sudah dihapus dari Pustaka Produksi).</div>
  return <JobPanel job={j} />
}

const fmt = (ts: number) => new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Satu tugas departemen: jalankan AI, lihat hasil per versi, revisi, tulis manual, setujui. */
export function TaskCard({ project, task, doc, open, onToggle, results, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; open: boolean; onToggle: () => void; results?: Partial<Record<DeptId, ResultDoc>>; onOpenDept?: (d: DeptId) => void }) {
  const d = deptById(task.dept)
  const robot = ROBOTS.find((r) => r.id === d.robot)!
  const ai = useAIStatus()
  const job = usePM((s) => s.running[project.id + ':' + task.dept])
  const resultsLoaded = usePM((s) => s.resultsLoaded)
  // STEP 8: riset web yang terhubung ke proyek ini (khusus tugas Riset)
  const allResearch = usePM((s) => s.research)
  const linked = useMemo(
    () => (task.dept === 'riset' ? allResearch.filter((r) => r.projectId === project.id || r.forwardedTo?.includes(project.id)) : []),
    [allResearch, task.dept, project.id],
  )
  const versions = doc?.versions ?? []
  const latest = versions[versions.length - 1]
  const [viewV, setViewV] = useState<number | null>(null)
  const [mode, setMode] = useState<'view' | 'revise' | 'manual'>('view')
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  // tampilkan versi terbaru setiap kali versi baru masuk
  useEffect(() => setViewV(null), [latest?.v])
  const shown = versions.find((v) => v.v === viewV) ?? latest
  const isLatest = shown && latest && shown.v === latest.v
  const locked = !!project.completedAt
  const canAI = aiUsable(ai) && !job && !locked
  const stale = task.status === 'in_progress' && !job && Date.now() - task.updatedAt > 6 * 60_000

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    if (!shown) return
    try {
      await navigator.clipboard.writeText(shown.text)
      notify('Teks disalin')
    } catch {
      notify('Tidak bisa menyalin di browser ini', 'err')
    }
  }

  return (
    <article className={'pm-task' + (open ? ' open' : '')} style={{ ['--c' as string]: d.color }} data-task={task.dept} data-status={task.status}>
      <button className="pm-task-head" onClick={onToggle} aria-expanded={open}>
        <span className="pm-dept-ico"><Icon name={d.icon} size={18} /></span>
        <span className="pm-task-title">
          <b>{d.name}</b>
          <small>
            {robot.name} · {d.deliverable}
            {task.versions ? ` · ${task.versions} versi` : ''}
            {task.approvedV != null ? ` · v${task.approvedV} disetujui` : ''}
          </small>
        </span>
        <TaskBadge status={task.status} />
      </button>

      {open && (
        <div className="pm-task-body">
          {task.lastError && <div className="pm-error">{task.lastError}</div>}
          {stale && <div className="pm-error warn">Proses sebelumnya terhenti (halaman ditutup saat AI bekerja). Jalankan ulang atau tulis manual.</div>}

          {task.dept === 'naskah' && isScriptProject(project) ? (
            <ScriptStudio project={project} task={task} doc={doc} results={results ?? {}} ai={ai} onOpenDept={onOpenDept} />
          ) : task.dept === 'visual' && isVisualProject(project) ? (
            <VisualStudio project={project} task={task} doc={doc} results={results ?? {}} ai={ai} onOpenDept={onOpenDept} />
          ) : task.dept === 'publikasi' && isSocialProject(project) ? (
            <SocialStudio project={project} task={task} doc={doc} results={results ?? {}} ai={ai} onOpenDept={onOpenDept} />
          ) : (
          <>
          {task.dept === 'audio' && isScriptProject(project) && <AudioStudio project={project} task={task} doc={doc} results={results ?? {}} onOpenDept={onOpenDept} />}
          {task.dept === 'editing' && isVisualProject(project) && <VideoStudio project={project} task={task} doc={doc} results={results ?? {}} onOpenDept={onOpenDept} />}
          {(task.dept === 'audio' || task.dept === 'editing') && (isScriptProject(project) || isVisualProject(project)) && (
            <div className="pd-sep">Versi hasil tugas {d.name} {versions.length ? '' : '· arahan teks dari Claude atau hasil render'}</div>
          )}

          {job ? (
            <div className="pm-result live">
              <div className="pm-result-meta">
                <span className="pm-live-dot" /> {job.revision ? 'Claude merevisi…' : 'Claude sedang mengerjakan…'}
                <button className="pm-btn sm" onClick={() => stopDept(project.id, task.dept)}>
                  <Icon name="stop" size={14} /> Hentikan
                </button>
              </div>
              <pre className="pm-text">{job.text || 'Berpikir…'}</pre>
            </div>
          ) : shown ? (
            <div className="pm-result">
              {versions.length > 1 && (
                <div className="pm-versions" role="tablist" aria-label="Versi">
                  {versions.map((v) => (
                    <button key={v.v} className={'pm-ver' + (v.v === shown.v ? ' on' : '') + (v.v === task.approvedV ? ' ok' : '')} onClick={() => setViewV(v.v)} title={v.note ?? ''}>
                      v{v.v}
                      {v.v === task.approvedV && <Icon name="check" size={12} />}
                    </button>
                  ))}
                </div>
              )}
              <div className="pm-result-meta">
                <span>
                  v{shown.v} · {shown.source === 'manual' ? 'Ditulis manual' : shown.model ?? 'Claude'} · {fmt(shown.createdAt)}
                  {shown.truncated ? ' · terpotong' : ''}
                </span>
                <button className="pm-btn sm ghost" onClick={copy} aria-label="Salin teks">
                  <Icon name="copy" size={14} /> Salin
                </button>
              </div>
              {shown.note && <div className="pm-note">Catatan revisi: {shown.note}</div>}
              <pre className="pm-text">{shown.text}</pre>
              {shown.productionId && <LinkedJob id={shown.productionId} />}
            </div>
          ) : (
            <div className="pm-empty sm">{resultsLoaded ? 'Belum ada hasil. Jalankan AI atau tulis hasil secara manual.' : 'Memuat hasil…'}</div>
          )}

          {task.dept === 'riset' && !locked && (
            <div className="pm-task-research" data-research-link>
              <span>
                <b>Riset web (Claude + sumber nyata)</b>
                {linked.length
                  ? ' · ' + linked.slice(0, 3).map((r) => `${r.topic} – ${RESEARCH_STATUS[r.status].label}`).join('; ')
                  : ' · fakta, kronologi & tautan sumber terverifikasi'}
              </span>
              {linked.length > 0 && (
                <button className="pm-btn sm" onClick={() => openResearch({ mode: 'detail', id: linked[0].id })}>Lihat riset</button>
              )}
              <button className="pm-btn sm primary" onClick={() => openResearch({ mode: 'create', prefill: { topic: project.name, projectId: project.id, notes: project.brief.slice(0, 500) } })}>
                <Icon name="search" size={14} /> Minta riset web
              </button>
            </div>
          )}

          {mode === 'revise' && !job && (
            <div className="pm-editor">
              <label className="pm-field">
                <span>Catatan revisi untuk Claude</span>
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. Hook kurang kuat, buat lebih santai, tambahkan contoh nyata…" autoFocus />
              </label>
              <div className="pm-row">
                <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
                <button className="pm-btn primary" disabled={!note.trim() || !canAI} onClick={() => (runDept(project.id, task.dept, note.trim()), setNote(''), setMode('view'))}>
                  <Icon name="revise" size={14} /> Kirim revisi ke AI
                </button>
              </div>
            </div>
          )}
          {mode === 'manual' && !job && (
            <div className="pm-editor">
              <label className="pm-field">
                <span>Tulis / edit hasil (disimpan sebagai versi baru)</span>
                <textarea rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
              </label>
              <label className="pm-field">
                <span>Catatan (opsional)</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang diubah?" />
              </label>
              <div className="pm-row">
                <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
                <button className="pm-btn primary" disabled={!draft.trim() || busy} onClick={() => act(async () => { await saveManual(project.id, task.dept, draft, note); setNote(''); setMode('view') })}>
                  Simpan versi
                </button>
              </div>
            </div>
          )}

          {mode === 'view' && !job && !locked && (
            <div className="pm-actions">
              {!versions.length ? (
                <button className="pm-btn primary" disabled={!canAI} onClick={() => runDept(project.id, task.dept)} title={aiUsable(ai) ? '' : ai.detail}>
                  <Icon name="play" size={14} /> Jalankan AI
                </button>
              ) : (
                <>
                  {task.status !== 'approved' && shown && (
                    <button className="pm-btn ok" disabled={busy} onClick={() => act(() => approve(project.id, task.dept, shown.v))}>
                      <Icon name="check" size={14} /> Setujui v{shown.v}
                    </button>
                  )}
                  {task.status === 'approved' && (
                    <button className="pm-btn" disabled={busy} onClick={() => act(() => reopenTask(project.id, task.dept))}>
                      Buka lagi untuk revisi
                    </button>
                  )}
                  {task.status !== 'approved' && (
                    <button className="pm-btn" disabled={!canAI} onClick={() => setMode('revise')} title={aiUsable(ai) ? '' : ai.detail}>
                      <Icon name="revise" size={14} /> Revisi dengan AI
                    </button>
                  )}
                  {task.status !== 'approved' && (
                    <button className="pm-btn" disabled={!canAI} onClick={() => runDept(project.id, task.dept)} title="Buat ulang dari awal">
                      <Icon name="play" size={14} /> Buat ulang
                    </button>
                  )}
                  {!isLatest && shown && task.status !== 'approved' && (
                    <button className="pm-btn" disabled={busy} onClick={() => act(() => restoreVersion(project.id, task.dept, shown.v))}>
                      <Icon name="history" size={14} /> Pulihkan v{shown.v}
                    </button>
                  )}
                </>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn ghost" onClick={() => (setDraft(shown?.text ?? ''), setNote(''), setMode('manual'))}>
                  <Icon name="edit" size={14} /> {versions.length ? 'Edit manual' : 'Tulis manual'}
                </button>
              )}
            </div>
          )}
          </>
          )}
          {!aiUsable(ai) && !locked && (
            <div className="pm-ai-off">
              <ProviderPill status={ai} prefix="Claude" />
              <small>{ai.detail}</small>
            </div>
          )}

          {d.media.length > 0 && !(task.dept === 'visual' && isVisualProject(project)) && !(task.dept === 'audio' && isScriptProject(project)) && !(task.dept === 'editing' && isVisualProject(project)) && !(task.dept === 'publikasi' && isSocialProject(project)) && (
            <div className="pm-media">
              {d.media.map((m) => {
                const meta = MEDIA_INTEGRATIONS.find((x) => x.id === m)!
                const st = mediaStatus(m)
                return (
                  <div className="pm-media-row" key={m} data-media={m}>
                    <span>
                      <b>{meta.name}</b>
                      <small>{meta.purpose}</small>
                    </span>
                    <ProviderPill status={st} />
                    <button className="pm-btn sm" disabled title={st.detail}>
                      Generate
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </article>
  )
}
