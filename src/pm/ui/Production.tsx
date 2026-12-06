import { KilatCard } from './KilatCard'
import { useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { timeAgo } from '../catalog'
import { normalizeProdResult } from '../production/build'
import { ENGINE, fmtBytes, productionCommand } from '../production/catalog'
import { blobUrl } from '../production/media'
import type { ProductionJob } from '../production/types'
import { deleteProduction, notify, openProject, pm, requeueProduction, usePM } from '../pmStore'
import { copyText, HematToggle, JobPanel, ProdBadge, RenderHow } from './ProdShared'
import { useHemat } from '../tokenMode'

function JobCard({ j }: { j: ProductionJob }) {
  const res = normalizeProdResult(j.result)
  const poster = res?.files.find((f) => f.posterId)?.posterId
  const size = res?.files.reduce((n, f) => n + f.sizeBytes, 0) ?? 0
  return (
    <button className="pm-card pd-card" onClick={() => pm.set({ prodView: { id: j.id } })} data-prod={j.id} data-kind={j.kind}>
      <div className="pd-thumb">
        {poster ? <img src={blobUrl(poster)} alt="" /> : <Icon name={j.kind === 'audio' ? 'mic' : 'film'} size={26} />}
      </div>
      <div className="pd-card-main">
        <div className="pm-card-top">
          <b className="pm-card-name">{j.title}</b>
          <ProdBadge status={j.status} />
        </div>
        <div className="pm-card-meta">
          {j.kind === 'audio' ? 'Voice over' : 'Video ' + (j.video?.settings.formats.join(' + ') ?? '')} · {j.projectName}
          {res ? ` · ${res.durationSec.toFixed(0)} dtk · ${fmtBytes(size)}` : ''}
        </div>
        <span className="pm-muted">{timeAgo(j.updatedAt)}</span>
      </div>
    </button>
  )
}

function JobDetail({ j }: { j: ProductionJob }) {
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  const res = normalizeProdResult(j.result)
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
    } catch (e) {
      notify((e as Error).message, 'err')
    }
  }
  return (
    <div className="pd-detail" data-prod-detail={j.id}>
      <div className="pm-toolbar">
        <button className="pm-btn ghost" onClick={() => pm.set({ prodView: {} })}>
          <Icon name="back" size={15} /> Pustaka
        </button>
        <span className="rs-grow" />
        {j.projectId && (
          <button className="pm-btn" onClick={() => (pm.set({ tab: 'projects' }), openProject(j.projectId!))}>Buka proyek</button>
        )}
      </div>
      <h3 className="pd-title">{j.title} <ProdBadge status={j.status} /></h3>
      <div className="pm-muted">
        {j.kind === 'audio' ? `Voice over · ${j.segments?.length ?? 0} bagian` : `Video · ${j.video?.scenes.filter((s) => s.include).length ?? 0} adegan · ${j.video?.settings.formats.join(' + ')} · ${j.video?.settings.resolution}`}
        {' · '}suara {j.audio.voice}, ×{j.audio.rate}, nada {j.audio.pitch}, intonasi {j.audio.intonation}
        {j.worker ? ` · dikerjakan ${j.worker}` : ''}
      </div>
      {j.note && <div className="pm-note">Catatan render ulang: {j.note}</div>}

      {(j.status === 'queued' || j.status === 'running') && <RenderHow job={j} />}
      {j.status === 'failed' && <div className="pm-error">Render gagal: {j.error || 'tanpa keterangan'}</div>}
      {j.status === 'done' && <JobPanel job={j} />}

      {res && res.timeline.length > 0 && (
        <details className="pd-log">
          <summary>Linimasa hasil ({res.timeline.length})</summary>
          <ol>
            {res.timeline.map((t, i) => (
              <li key={i}>[{t.start.toFixed(1)}–{t.end.toFixed(1)} dtk] {t.label}</li>
            ))}
          </ol>
        </details>
      )}
      {res && res.log.length > 0 && (
        <details className="pd-log">
          <summary>Log render</summary>
          <pre>{res.log.join('\n')}</pre>
        </details>
      )}

      {j.status !== 'running' && (
        <div className="pm-editor">
          <label className="pm-field">
            <span>Render ulang (opsional: catatan untuk Claude)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. musik lebih pelan, suara lebih lambat…" />
          </label>
          <div className="pm-row">
            <button className="pm-btn" onClick={() => act(() => requeueProduction(j.id, note))} data-requeue-prod>
              <Icon name="revise" size={14} /> Render ulang
            </button>
            {!confirm ? (
              <button className="pm-btn ghost" onClick={() => setConfirm(true)} data-delete-prod>
                <Icon name="trash" size={14} /> Hapus
              </button>
            ) : (
              <>
                <button className="pm-btn danger" onClick={() => act(() => deleteProduction(j.id, true))} data-delete-files>Hapus + file hasil</button>
                <button className="pm-btn" onClick={() => act(() => deleteProduction(j.id, false))} data-delete-only>Hapus dari daftar saja</button>
                <button className="pm-btn ghost" onClick={() => setConfirm(false)}>Batal</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** STEP 11 – Pustaka Produksi: semua hasil audio/video, bisa diputar & diunduh dari iPhone */
export function Production() {
  useHemat()
  const items = usePM((s) => s.production)
  const view = usePM((s) => s.prodView)
  const [kind, setKind] = useState<'all' | 'audio' | 'video'>('all')
  const cur = view.id ? items.find((j) => j.id === view.id) : null
  if (cur) return <JobDetail j={cur} />
  const queued = items.filter((j) => j.status === 'queued').length
  const list = items.filter((j) => kind === 'all' || j.kind === kind)
  return (
    <div className="rs pd-lib" data-prod-library>
      <KilatCard />
      <div className="rs-how">
        <b><Icon name="film" size={15} /> Pustaka Produksi – audio & video yang benar-benar dirender</b>
        <small>
          File tersimpan di penyimpanan artifact Claude milik Anda: buka link artifact ini di iPhone untuk memutar & mengunduh (MP4, MP3, ZIP berisi WAV + subtitle SRT).
          Mesin: {ENGINE.tts}; {ENGINE.video}. Pekerjaan dibuat dari Studio Audio (tugas Audio) dan Studio Video (tugas Editing) di setiap proyek.
        </small>
      </div>
      <div className="pm-toolbar">
        <div className="pm-choices">
          {(['all', 'audio', 'video'] as const).map((k) => (
            <button key={k} className={'pm-choice sm' + (kind === k ? ' on' : '')} onClick={() => setKind(k)} data-prod-filter={k}>
              {k === 'all' ? 'Semua' : k === 'audio' ? 'Audio' : 'Video'}
            </button>
          ))}
        </div>
        <span className="rs-grow" />
        <span className="pm-muted">{items.length} pekerjaan · {queued} menunggu Claude</span>
        <HematToggle />
        {queued > 0 && (
          <button className="pm-btn" onClick={() => copyText(productionCommand())} data-copy-all-prod>
            <Icon name="copy" size={15} /> Salin perintah ({queued})
          </button>
        )}
      </div>
      {list.length === 0 && (
        <div className="pm-empty">
          <b>Belum ada hasil produksi.</b>
          <span>Buka proyek → tugas "Audio & Voice Over" untuk membuat voice over, atau "Editing & Produksi" untuk menyusun & merender video.</span>
        </div>
      )}
      <div className="pm-grid">
        {list.map((j) => (
          <JobCard key={j.id} j={j} />
        ))}
      </div>
    </div>
  )
}
