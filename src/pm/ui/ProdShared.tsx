import { useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { ENGINE, fmtBytes, PROD_STATUS, productionCommand } from '../production/catalog'
import { normalizeProdResult } from '../production/build'
import { blobUrl, saveAsset } from '../production/media'
import type { ProdFile, ProductionJob } from '../production/types'
import { linkProduction, notify, openProduction } from '../pmStore'
import { timeAgo } from '../catalog'
import { setHemat, useHemat } from '../tokenMode'

/** saklar mode hemat token (mengubah perintah yang disalin ke chat Claude) */
export function HematToggle({ what = 'render' }: { what?: 'render' | 'riset' }) {
  const on = useHemat()
  return (
    <button
      className={'pm-choice sm hemat' + (on ? ' on' : '')}
      aria-pressed={on}
      onClick={() => {
        setHemat(!on)
        notify(!on ? 'Mode hemat token AKTIF' : 'Mode hemat token mati – protokol lengkap')
      }}
      title={
        what === 'riset'
          ? 'Hemat: maks 3 pencarian & 5 sumber, ringkasan pendek'
          : 'Hemat: 1 skrip render, 1 kali unggah, tanpa melihat bingkai, laporan 1 baris'
      }
      data-hemat={on ? 'on' : 'off'}
    >
      <Icon name="spark" size={13} /> Hemat token: {on ? 'AKTIF' : 'MATI'}
    </button>
  )
}

export async function copyText(t: string, ok = 'Perintah disalin – tempel di chat Claude') {
  try {
    await navigator.clipboard.writeText(t)
    notify(ok)
  } catch {
    notify('Tidak bisa menyalin di browser ini', 'err')
  }
}

export function ProdBadge({ status }: { status: ProductionJob['status'] }) {
  const m = PROD_STATUS[status]
  return (
    <span className="pm-badge" style={{ ['--c' as string]: m.color }} data-pstatus={status}>
      {m.label}
    </span>
  )
}

/** penjelasan jujur cara kerja render + perintah untuk Claude */
export function RenderHow({ job, compact }: { job?: ProductionJob; compact?: boolean }) {
  const hemat = useHemat()
  return (
    <div className="pd-how" data-render-how>
      <b><Icon name="cloud" size={15} /> Render nyata oleh Claude di cloud</b>
      {!compact && (
        <ol>
          <li>Pekerjaan tersimpan di database cloud Anda (status <i>Menunggu Claude</i>).</li>
          <li>Salin perintah lalu kirim ke Claude di chat (Claude Code) – atau cukup tulis <i>"jalankan produksi NEO"</i>.</li>
          <li>Claude merender di container cloud: {ENGINE.tts}; {ENGINE.video}; musik: {ENGINE.music}.</li>
          <li>File MP4/MP3/WAV asli diunggah ke penyimpanan artifact → bisa diputar & diunduh dari iPhone.</li>
        </ol>
      )}
      {job && (job.status === 'queued' || job.status === 'running') && (
        <div className="pd-hemat-row">
          <HematToggle />
          <span className="pm-muted">{hemat ? 'Tips: kumpulkan beberapa pekerjaan, lalu kirim SATU perintah "semua" di chat BARU.' : 'Protokol lengkap: Claude juga memeriksa bingkai video (lebih banyak token).'}</span>
        </div>
      )}
      {job && (job.status === 'queued' || job.status === 'running') && (
        <div className="pd-cmd">
          <code>{productionCommand(job)}</code>
          <button className="pm-btn sm" onClick={() => copyText(productionCommand(job))} data-copy-prod>
            <Icon name="copy" size={14} /> Salin perintah
          </button>
        </div>
      )}
    </div>
  )
}

function DownloadBtn({ f, entry, filename, label }: { f: ProdFile; entry?: string; filename: string; label: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      className="pm-btn sm"
      disabled={busy}
      data-dl={entry ? 'mp3' : f.format}
      onClick={async () => {
        setBusy(true)
        try {
          const r = await saveAsset(f.assetId, filename, entry)
          notify(r === 'saved' ? 'File disimpan' : 'Unduhan dibatalkan')
        } catch (e) {
          notify((e as Error).message, 'err')
        } finally {
          setBusy(false)
        }
      }}
    >
      <Icon name="download" size={14} /> {busy ? 'Menyiapkan…' : label}
    </button>
  )
}

const base = (n: string) => n.replace(/\.[^.]+$/, '')

/** pemutar + unduhan untuk file hasil render (hanya aset yang benar-benar ada) */
export function ProdFiles({ job }: { job: ProductionJob }) {
  const res = normalizeProdResult(job.result)
  const [broken, setBroken] = useState<Record<string, 'gone' | 'codec'>>({})
  if (!res) return <div className="pm-empty sm warn">Hasil render tidak berisi file yang valid.</div>
  const videos = res.files.filter((f) => f.role === 'video')
  const audio = res.files.find((f) => f.role === 'audio-preview')
  const packs = res.files.filter((f) => f.role === 'audio-pack' || f.role === 'video-pack')
  // galat pemutar: bedakan file hilang (404) dari browser yang tidak bisa memutar format ini
  const gone = (id: string) =>
    fetch(blobUrl(id), { method: 'HEAD' })
      .then((r) => setBroken((b) => ({ ...b, [id]: r.status === 404 ? 'gone' : 'codec' })))
      .catch(() => setBroken((b) => ({ ...b, [id]: 'gone' })))
  const Broken = ({ id }: { id: string }) => (
    <div className="pm-empty sm warn" data-broken={broken[id]}>
      {broken[id] === 'gone' ? 'File tidak ditemukan di penyimpanan (mungkin sudah dihapus).' : 'Browser ini tidak bisa memutar file ini – unduh untuk membukanya (iPhone/Safari bisa memutarnya).'}
    </div>
  )
  return (
    <div className="pd-files" data-prod-files>
      {audio && (
        <div className="pd-file" data-file="audio">
          <b>{audio.label}</b>
          {broken[audio.assetId] ? (
            <Broken id={audio.assetId} />
          ) : (
            <audio controls preload="metadata" src={blobUrl(audio.assetId)} onError={() => gone(audio.assetId)} />
          )}
          <small>{audio.durationSec?.toFixed(1).replace('.', ',')} dtk · {fmtBytes(audio.sizeBytes)}</small>
        </div>
      )}
      {videos.length > 0 && (
        <div className={'pd-videos n' + videos.length}>
          {videos.map((f) => (
            <div className={'pd-file pd-video ' + (f.aspect === '9:16' ? 'v' : 'h')} key={f.assetId} data-file={'video-' + f.aspect}>
              <b>{f.label}</b>
              {broken[f.assetId] ? (
                <Broken id={f.assetId} />
              ) : (
                <video controls playsInline preload="metadata" src={blobUrl(f.assetId)} poster={f.posterId ? blobUrl(f.posterId) : undefined} onError={() => gone(f.assetId)} />
              )}
              <small>{f.width}×{f.height} · {f.durationSec?.toFixed(1).replace('.', ',')} dtk · {fmtBytes(f.sizeBytes)} · MP4 (H.264/AAC)</small>
              <div className="pm-row">
                <DownloadBtn f={f} filename={f.name} label="Unduh MP4" />
              </div>
            </div>
          ))}
        </div>
      )}
      {packs.map((f) => (
        <div className="pd-file pd-pack" key={f.assetId} data-file={f.role}>
          <b>{f.label}</b>
          {f.contains && <small>Isi: {f.contains.join(', ')}</small>}
          <div className="pm-row">
            {f.mp3Entry && <DownloadBtn f={f} entry={f.mp3Entry} filename={base(f.name).replace(/-paket$/, '') + (f.role === 'video-pack' ? '-vo' : '') + '.mp3'} label="Unduh MP3" />}
            <DownloadBtn f={f} filename={f.name} label={`Unduh ZIP (${fmtBytes(f.sizeBytes)})`} />
          </div>
        </div>
      ))}
      <small className="pm-muted">Mesin: {res.engine}{res.renderSec ? ` · dirender ${res.renderSec.toFixed(0)} dtk` : ''}</small>
      {res.warnings.length > 0 && (
        <ul className="pd-warn">
          {res.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** ringkasan satu pekerjaan produksi di dalam studio proyek */
export function JobPanel({ job }: { job: ProductionJob }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="pd-job" data-job={job.id} data-jstatus={job.status}>
      <div className="pd-job-head">
        <b>{job.kind === 'audio' ? 'Voice over' : 'Video'} · {job.title}</b>
        <ProdBadge status={job.status} />
        <span className="pm-muted">{timeAgo(job.updatedAt)}</span>
        <button className="pm-btn sm ghost" onClick={() => openProduction(job.id)}>Pustaka</button>
      </div>
      {(job.status === 'queued' || job.status === 'running') && <RenderHow job={job} compact />}
      {job.status === 'failed' && <div className="pm-error">Render gagal: {job.error || 'tanpa keterangan'}</div>}
      {job.status === 'done' && <ProdFiles job={job} />}
      {job.status === 'done' && job.projectId && normalizeProdResult(job.result) && (
        <div className="pm-row">
          {job.linkedV ? (
            <span className="pm-muted">Sudah masuk ke tugas sebagai v{job.linkedV}</span>
          ) : (
            <button
              className="pm-btn primary sm"
              disabled={busy}
              data-link-prod
              onClick={async () => {
                setBusy(true)
                try {
                  await linkProduction(job.id)
                } catch (e) {
                  notify((e as Error).message, 'err')
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Icon name="check" size={14} /> Masukkan ke tugas (versi baru)
            </button>
          )}
        </div>
      )}
    </div>
  )
}
