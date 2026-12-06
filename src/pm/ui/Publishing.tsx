import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { fmtBytes } from '../production/catalog'
import { blobUrl, saveAsset } from '../production/media'
import {
  approvePost, cancelPost, cancelQueuedUpload, deletePost, editPost, markManual, notify, openProject, pm, publishPost, refreshPostFromPack, reopenPost, revisePost, saveAccount, usePM,
} from '../pmStore'
import { ACTION_LABEL, CONNECT_GUIDE, fmtWhen, fromLocalInput, LIMITS, POST_STATUS, social, SOCIAL, toLocalInput, YT_CATEGORIES, ytCategory } from '../social/catalog'
import { captionWithTags, checkContent, normTags, postHash } from '../social/pack'
import { publishBlocker, publisherStatus } from '../social/publish'
import { youtubeCommand, youtubePlan } from '../social/youtube'
import { ARTIFACT_SLUG } from '../research/catalog'
import type { PostContent, PostStatus, SocialPlatform, SocialPost } from '../social/types'
import { videoOptions } from '../social/videos'
import { copyText } from './ProdShared'
import { ConnBadge, Counter, Issues } from './SocialStudio'

const act = async (fn: () => Promise<unknown>) => {
  try {
    await fn()
  } catch (e) {
    notify((e as Error).message, 'err')
  }
}

function PostBadge({ status }: { status: PostStatus }) {
  return <i className="so-status" style={{ ['--s' as string]: POST_STATUS[status].color }} data-post-status={status}>{POST_STATUS[status].label}</i>
}

function PlatChip({ p }: { p: SocialPlatform }) {
  return <span className="so-chip" style={{ ['--c' as string]: social(p).color }}>{social(p).label}</span>
}

/** pratinjau gaya ponsel (rancangan sendiri) – memakai video & poster hasil render nyata */
function PostPreview({ x }: { x: SocialPost }) {
  const c = x.content
  const vertical = x.media?.aspect !== '16:9'
  const [play, setPlay] = useState(false)
  useEffect(() => setPlay(false), [x.media?.assetId])
  const media = x.media ? (
    play ? (
      <video src={blobUrl(x.media.assetId)} controls autoPlay playsInline poster={x.media.posterId ? blobUrl(x.media.posterId) : undefined} />
    ) : (
      <button className="so-pv-poster" onClick={() => setPlay(true)} aria-label="Putar video">
        {x.media.posterId ? <img src={blobUrl(x.media.posterId)} alt="" /> : <span className="so-pv-blank" />}
        <span className="so-pv-play"><Icon name="play" size={22} /></span>
      </button>
    )
  ) : (
    <div className="so-pv-none">Video belum dipilih</div>
  )
  return (
    <div className={'so-pv ' + (vertical ? 'v' : 'h')} style={{ ['--c' as string]: social(x.platform).color }} data-preview={x.platform}>
      <div className="so-pv-bar"><PlatChip p={x.platform} /><span>Pratinjau</span></div>
      <div className="so-pv-media">{media}</div>
      <div className="so-pv-body">
        <div className="so-pv-acc"><span className="so-pv-ava"><Icon name="user" size={14} /></span><b data-preview-account>{x.account || '(akun belum diisi)'}</b></div>
        {x.platform === 'youtube' ? (
          <>
            <b className="so-pv-title" data-preview-title>{c.title}</b>
            <small className="pm-muted">{ytCategory(c.categoryId)?.label ?? 'Tanpa kategori'} · {c.privacy === 'private' ? 'Privat' : c.privacy === 'unlisted' ? 'Tidak publik' : 'Publik'}</small>
            <pre className="so-pv-text">{c.description}</pre>
            {!!c.tags?.length && <small className="pm-muted">Tag: {c.tags.join(', ')}</small>}
          </>
        ) : (
          <pre className="so-pv-text" data-preview-caption>{captionWithTags(c)}</pre>
        )}
        {c.thumbnail && (
          <div className="so-pv-thumb"><Icon name="spark" size={13} /> Thumbnail/cover: <b>“{c.thumbnail.textOverlay}”</b> – {c.thumbnail.concept}</div>
        )}
      </div>
    </div>
  )
}

/** edit isi posting (membatalkan persetujuan) */
function PostEditor({ x, onClose }: { x: SocialPost; onClose: () => void }) {
  const jobs = usePM((s) => s.production)
  const opts = useMemo(() => videoOptions(jobs, x.projectId), [jobs, x.projectId])
  const [c, setC] = useState<PostContent>(() => JSON.parse(JSON.stringify(x.content)))
  const [account, setAccount] = useState(x.account)
  const [video, setVideo] = useState(x.media?.assetId ?? '')
  const [when, setWhen] = useState(toLocalInput(x.scheduledAt))
  const [busy, setBusy] = useState(false)
  const yt = x.platform === 'youtube'
  const max = x.platform === 'instagram' ? LIMITS.igCaption : LIMITS.ttCaption
  const save = async () => {
    setBusy(true)
    const media = video ? opts.find((o) => o.key === video)?.media ?? x.media : null
    await act(() => editPost(x.id, { content: c, account: account.trim(), media, scheduledAt: fromLocalInput(when) }))
    setBusy(false)
    onClose()
  }
  return (
    <div className="pm-editor" data-post-editor>
      <label className="pm-field"><span>Akun tujuan (nama/handle – tidak ada password)</span><input value={account} onChange={(e) => setAccount(e.target.value)} autoComplete="off" data-edit-account /></label>
      {yt ? (
        <>
          <label className="pm-field"><span>Judul <Counter n={(c.title ?? '').length} max={LIMITS.ytTitle} warn={70} /></span><input value={c.title ?? ''} onChange={(e) => setC({ ...c, title: e.target.value })} data-edit-post-title /></label>
          <label className="pm-field"><span>Deskripsi <Counter n={(c.description ?? '').length} max={LIMITS.ytDescription} /></span><textarea rows={6} value={c.description ?? ''} onChange={(e) => setC({ ...c, description: e.target.value })} /></label>
          <label className="pm-field"><span>Tag (koma)</span><input defaultValue={(c.tags ?? []).join(', ')} onChange={(e) => setC({ ...c, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} /></label>
          <label className="pm-field"><span>Kategori</span>
            <select value={c.categoryId ?? ''} onChange={(e) => setC({ ...c, categoryId: Number(e.target.value) })}>{YT_CATEGORIES.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
          </label>
        </>
      ) : (
        <>
          <label className="pm-field"><span>Caption <Counter n={captionWithTags(c).length} max={max} warn={x.platform === 'tiktok' ? 150 : undefined} /></span><textarea rows={5} value={c.caption ?? ''} onChange={(e) => setC({ ...c, caption: e.target.value })} data-edit-post-caption /></label>
          <label className="pm-field"><span>Hashtag</span><input defaultValue={c.hashtags.join(' ')} onChange={(e) => setC({ ...c, hashtags: normTags(e.target.value.split(/[\s,]+/)) })} /></label>
        </>
      )}
      <label className="pm-field"><span>Video</span>
        <select value={video} onChange={(e) => setVideo(e.target.value)}>
          <option value="">— pilih video —</option>
          {opts.map((o) => <option key={o.key} value={o.key}>{o.label}{o.ownProject ? '' : ' (proyek lain)'}</option>)}
        </select>
      </label>
      <div className="so-grid2">
        <label className="pm-field"><span>Jadwal</span><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} data-edit-when /></label>
        <label className="pm-field"><span>Privasi</span>
          <select value={c.privacy} onChange={(e) => setC({ ...c, privacy: e.target.value as PostContent['privacy'] })}>
            <option value="public">Publik</option>{yt && <option value="unlisted">Tidak publik</option>}<option value="private">Privat</option>
          </select>
        </label>
      </div>
      {x.status === 'approved' && <div className="pm-error warn">Menyimpan perubahan membatalkan persetujuan – posting perlu di-APPROVE ulang.</div>}
      <div className="pm-row">
        <button className="pm-btn" onClick={onClose}>Batal</button>
        <button className="pm-btn primary" disabled={busy} onClick={save} data-save-post>Simpan perubahan</button>
      </div>
    </div>
  )
}

function ConnectGuide({ p, open: initial = false }: { p: SocialPlatform; open?: boolean }) {
  const [open, setOpen] = useState(initial)
  const g = CONNECT_GUIDE[p]
  return (
    <div className="so-guide" data-guide={p}>
      <button className="sc-set-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><Icon name="link" size={13} /> Cara menghubungkan {social(p).label} (OAuth resmi)</span>
        <Icon name={open ? 'collapse' : 'expand'} size={13} />
      </button>
      {open && (
        <div className="so-guide-body">
          <b>Yang dibutuhkan</b>
          <ul>{g.needs.map((n) => <li key={n}>{n}</li>)}</ul>
          <b>Langkah</b>
          <ol>{g.steps.map((n) => <li key={n}>{n}</li>)}</ol>
          <ul className="so-notes">{g.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <small>Password akun tidak pernah diminta atau disimpan di aplikasi ini. Token OAuth hanya disimpan di server perantara.</small>
          <a href={g.docs} target="_blank" rel="noreferrer">Dokumentasi resmi ↗</a>
        </div>
      )}
    </div>
  )
}

function PostDetail({ x }: { x: SocialPost }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'revise' | 'cancel' | 'manual'>('view')
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const issues = checkContent(x.platform, x.content)
  const hardIssues = issues.filter((i) => i.level === 'err')
  const st = publisherStatus(x.platform)
  const hashOk = !!x.approvedHash && x.approvedHash === postHash(x)
  const blocker = publishBlocker(x)
  const done = x.status === 'published' || x.status === 'manual' || x.status === 'scheduled'
  const yt = x.platform === 'youtube' ? youtubePlan(x) : null
  const canDecide = ['pending', 'revise', 'failed'].includes(x.status)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    await act(fn)
    setBusy(false)
  }
  const ext = x.media?.name.split('.').pop() ?? 'mp4'
  return (
    <div className="so-detail" data-post-detail={x.id} data-status={x.status}>
      <div className="pm-toolbar">
        <button className="pm-btn ghost" onClick={() => pm.set({ postView: { mode: 'queue' } })}><Icon name="back" size={15} /> Antrean</button>
        <span className="rs-grow" />
        <button className="pm-btn" onClick={() => (pm.set({ tab: 'projects' }), openProject(x.projectId))}>Buka proyek</button>
      </div>

      <div className="so-detail-grid">
        <PostPreview x={x} />
        <div className="so-side">
          <div className="so-target" data-target>
            <div><small>Platform</small><PlatChip p={x.platform} /></div>
            <div><small>Akun tujuan</small><b data-target-account>{x.account || '—'}</b></div>
            <div><small>Koneksi API</small><ConnBadge platform={x.platform} /></div>
            <div><small>Jadwal</small><b>{fmtWhen(x.scheduledAt)}</b></div>
            <div><small>Proyek</small><b>{x.projectName}</b></div>
            <div><small>Video</small><b>{x.media ? `${x.media.aspect} · ${x.media.durationSec?.toFixed(0) ?? '?'} dtk · ${fmtBytes(x.media.sizeBytes)}` : '—'}</b></div>
            <div><small>Status</small><PostBadge status={x.status} /></div>
          </div>
          <Issues list={issues} />

          {mode === 'view' && canDecide && (
            <div className="so-decide" data-decide>
              <button className="pm-btn ok big" disabled={busy || hardIssues.length > 0 || !x.account.trim() || !x.media} onClick={() => run(() => approvePost(x.id))} data-approve
                title={hardIssues.length ? 'Perbaiki dulu masalah di atas' : ''}>
                <Icon name="check" size={16} /> APPROVE
              </button>
              <button className="pm-btn warn big" disabled={busy} onClick={() => setMode('revise')} data-revise><Icon name="revise" size={16} /> REVISE</button>
              <button className="pm-btn danger big" disabled={busy} onClick={() => setMode('cancel')} data-cancel><Icon name="close" size={16} /> CANCEL</button>
            </div>
          )}
          {mode === 'view' && canDecide && (!x.account.trim() || !x.media) && <small className="pm-muted">Isi akun tujuan & pilih video (Edit) sebelum APPROVE.</small>}

          {mode === 'revise' && (
            <div className="pm-editor" data-revise-form>
              <label className="pm-field"><span>Apa yang perlu direvisi?</span><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. judul terlalu panjang, ganti video ke versi 9:16…" autoFocus /></label>
              <small className="pm-muted">Posting ditandai “Perlu revisi”. Ubah isinya lewat Edit, atau revisi paket di tugas Publikasi lalu “Perbarui dari paket”.</small>
              <div className="pm-row">
                <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
                <button className="pm-btn primary" disabled={!note.trim() || busy} onClick={() => run(async () => { await revisePost(x.id, note); setNote(''); setMode('view') })} data-send-revise>Kirim REVISE</button>
              </div>
            </div>
          )}
          {mode === 'cancel' && (
            <div className="pm-editor" data-cancel-form>
              <label className="pm-field"><span>Alasan (opsional)</span><input value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <div className="pm-row">
                <button className="pm-btn" onClick={() => setMode('view')}>Kembali</button>
                <button className="pm-btn danger" disabled={busy} onClick={() => run(async () => { await cancelPost(x.id, note); setNote(''); setMode('view') })} data-confirm-cancel>Batalkan posting</button>
              </div>
            </div>
          )}
          {mode === 'edit' && <PostEditor x={x} onClose={() => setMode('view')} />}

          {mode === 'view' && x.status === 'approved' && (
            <div className="so-publish" data-publish-box>
              <div className="so-approved"><Icon name="check" size={14} /> Disetujui {x.approvedAt ? new Date(x.approvedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''} · sidik isi {hashOk ? 'cocok' : 'BERUBAH'}</div>
              {yt && <div className={'so-ytplan' + (yt.mode === 'too-soon' || yt.mode === 'past' ? ' warn' : '')} data-yt-plan={yt.mode}>📅 {yt.text}</div>}
              <button className="pm-btn primary big" disabled={busy} onClick={() => run(() => publishPost(x.id))} data-publish>
                <Icon name="upload" size={16} /> {yt ? (yt.mode === 'scheduled' ? 'Kirim ke YouTube (terjadwal)' : 'Kirim ke YouTube') : 'Unggah via API resmi'}
              </button>
              {blocker && <div className="pm-error warn" data-blocker>{blocker}</div>}
              {st.state !== 'ready' && <ConnectGuide p={x.platform} />}
              <div className="so-manual">
                <b>Atau unggah sendiri dari iPhone</b>
                <small>Unduh video & salin teks, unggah di aplikasi {social(x.platform).label}, lalu tempel tautan posting di sini.</small>
                <div className="pm-row wrap">
                  {x.media && <button className="pm-btn sm" onClick={() => act(() => saveAsset(x.media!.assetId, `${x.projectName.replace(/[^\w-]+/g, '_').slice(0, 40)}_${x.platform}.${ext}`))} data-dl-video><Icon name="download" size={13} /> Unduh video</button>}
                  {x.platform === 'youtube' ? (
                    <>
                      <button className="pm-btn sm ghost" onClick={() => copyText(x.content.title ?? '', 'Judul disalin')}><Icon name="copy" size={13} /> Judul</button>
                      <button className="pm-btn sm ghost" onClick={() => copyText(x.content.description ?? '', 'Deskripsi disalin')}><Icon name="copy" size={13} /> Deskripsi</button>
                    </>
                  ) : (
                    <button className="pm-btn sm ghost" onClick={() => copyText(captionWithTags(x.content), 'Caption disalin')} data-copy-caption><Icon name="copy" size={13} /> Caption + hashtag</button>
                  )}
                </div>
                {mode === 'view' && (
                  <div className="pm-row">
                    <input className="so-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… tautan posting" inputMode="url" data-manual-url />
                    <button className="pm-btn sm ok" disabled={!url.trim() || busy} onClick={() => run(() => markManual(x.id, url))} data-mark-manual>Sudah diunggah</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'view' && x.status === 'uploading' && x.platform === 'youtube' && (
            <div className="so-publish" data-yt-queued>
              <div className="so-approved"><Icon name="upload" size={14} /> Di antrean unggah YouTube – <b>menunggu Claude</b>. Belum ada apa pun di YouTube sampai Claude melaporkan hasilnya di sini.</div>
              <small className="pm-muted">{yt?.text}</small>
              <div className="pm-row wrap">
                <button className="pm-btn primary" onClick={() => copyText(youtubeCommand(ARTIFACT_SLUG, x))} data-yt-command><Icon name="copy" size={14} /> Salin perintah untuk Claude</button>
                <button className="pm-btn ghost" disabled={busy} onClick={() => run(() => cancelQueuedUpload(x.id))} data-yt-unqueue>Tarik dari antrean</button>
              </div>
              <small className="pm-muted">Tempel perintah itu di chat Claude. Claude mengunggah video sebagai privat + jadwal tayang, lalu memeriksa hasilnya langsung di YouTube.</small>
            </div>
          )}

          {x.status === 'scheduled' && x.youtube && (
            <div className="so-ytdone" data-yt-scheduled>
              📅 YouTube akan menayangkan otomatis pada <b>{fmtWhen(x.youtube.publishAt)}</b> (saat ini privat). Ubah/batalkan jadwal di YouTube Studio.
            </div>
          )}
          {x.youtube?.warning && <div className="pm-error warn" data-yt-warning>⚠ {x.youtube.warning}</div>}
          {x.status === 'published' && x.youtube && x.youtube.privacy !== 'public' && !x.youtube.warning && (
            <div className="so-ytdone" data-yt-privacy>Video di YouTube berstatus <b>{x.youtube.privacy === 'unlisted' ? 'tidak publik (unlisted)' : 'privat'}</b>.</div>
          )}
          {done && x.publishedUrl && (
            <div className="so-done" data-done>
              <Icon name="check" size={14} /> {x.status === 'manual' ? 'Diunggah manual oleh Anda' : x.status === 'scheduled' ? 'Terunggah ke YouTube (terjadwal)' : 'Terunggah lewat API'}:{' '}
              <a href={x.publishedUrl} target="_blank" rel="noreferrer">{x.publishedUrl}</a>
            </div>
          )}

          {mode === 'view' && !done && x.status !== 'uploading' && (
            <div className="pm-actions">
              {x.status !== 'cancelled' && <button className="pm-btn ghost" onClick={() => setMode('edit')} data-edit-post><Icon name="edit" size={14} /> Edit</button>}
              {x.status !== 'cancelled' && <button className="pm-btn ghost" onClick={() => run(() => refreshPostFromPack(x.id))} data-refresh-pack><Icon name="history" size={14} /> Perbarui dari paket</button>}
              {x.status === 'cancelled' && <button className="pm-btn" onClick={() => run(() => reopenPost(x.id))} data-reopen>Buka lagi</button>}
              {x.status === 'cancelled' && <button className="pm-btn danger" onClick={() => run(() => deletePost(x.id))} data-delete-post><Icon name="trash" size={14} /> Hapus</button>}
            </div>
          )}

          <div className="so-log" data-post-log>
            <b>Riwayat persetujuan</b>
            <ul>
              {[...x.log].reverse().map((l, i) => (
                <li key={i} data-log={l.action}>
                  <span>{new Date(l.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <b>{ACTION_LABEL[l.action] ?? l.action}</b>
                  {l.note && <small>{l.note}</small>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

function PostCard({ x }: { x: SocialPost }) {
  return (
    <button className="pm-card so-card" style={{ ['--c' as string]: social(x.platform).color }} onClick={() => pm.set({ postView: { mode: 'queue', id: x.id } })} data-post={x.id} data-platform={x.platform}>
      <div className="so-card-thumb">{x.media?.posterId ? <img src={blobUrl(x.media.posterId)} alt="" /> : <Icon name="film" size={22} />}</div>
      <div className="pd-card-main">
        <div className="pm-card-top"><PlatChip p={x.platform} /><PostBadge status={x.status} /></div>
        <b className="pm-card-name">{x.platform === 'youtube' ? x.content.title : (x.content.caption ?? '').split('\n')[0]}</b>
        <div className="pm-card-meta">{x.account || '(akun belum diisi)'} · {fmtWhen(x.scheduledAt)}</div>
        <span className="pm-muted">{x.projectName}</span>
      </div>
    </button>
  )
}

const FILTERS: { id: 'todo' | 'approved' | 'done' | 'cancelled' | 'all'; label: string; has: PostStatus[] }[] = [
  { id: 'todo', label: 'Perlu keputusan', has: ['pending', 'revise', 'failed'] },
  { id: 'approved', label: 'Disetujui', has: ['approved', 'uploading'] },
  { id: 'done', label: 'Terunggah', has: ['scheduled', 'published', 'manual'] },
  { id: 'cancelled', label: 'Dibatalkan', has: ['cancelled'] },
  { id: 'all', label: 'Semua', has: [] },
]

function Queue() {
  const posts = usePM((s) => s.posts)
  const [f, setF] = useState<(typeof FILTERS)[number]['id']>('todo')
  const list = useMemo(() => {
    const fl = FILTERS.find((x) => x.id === f)!
    return fl.id === 'all' ? posts : posts.filter((x) => fl.has.includes(x.status))
  }, [posts, f])
  return (
    <>
      <div className="pm-choices so-filters">
        {FILTERS.map((x) => {
          const n = x.id === 'all' ? posts.length : posts.filter((p) => x.has.includes(p.status)).length
          return <button key={x.id} className={'pm-choice sm' + (f === x.id ? ' on' : '')} onClick={() => setF(x.id)} data-pfilter={x.id}>{x.label} ({n})</button>
        })}
      </div>
      {!list.length && (
        <div className="pm-empty">
          {posts.length ? 'Tidak ada posting di filter ini.' : <><b>Belum ada rencana posting.</b><span>Buka proyek → tugas Publikasi → buat paket media sosial → setujui → “Siapkan publikasi & jadwal”.</span></>}
        </div>
      )}
      <div className="pm-grid">{list.map((x) => <PostCard key={x.id} x={x} />)}</div>
    </>
  )
}

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const dayKey = (ms: number) => {
  const d = new Date(ms)
  return `${ym(d)}-${String(d.getDate()).padStart(2, '0')}`
}

function Calendar() {
  const posts = usePM((s) => s.posts)
  const month = usePM((s) => s.postView.month) ?? ym(new Date(posts.find((x) => x.scheduledAt && x.status !== 'cancelled')?.scheduledAt ?? Date.now()))
  const [sel, setSel] = useState<string | null>(null)
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const lead = (first.getDay() + 6) % 7 // Senin di depan
  const byDay = useMemo(() => {
    const map: Record<string, SocialPost[]> = {}
    for (const x of posts) if (x.scheduledAt) (map[dayKey(x.scheduledAt)] ??= []).push(x)
    return map
  }, [posts])
  const shift = (n: number) => {
    setSel(null)
    pm.set({ postView: { mode: 'calendar', month: ym(new Date(y, m - 1 + n, 1)) } })
  }
  const today = dayKey(Date.now())
  const unscheduled = posts.filter((x) => !x.scheduledAt && x.status !== 'cancelled')
  const selList = sel ? byDay[sel] ?? [] : []
  return (
    <div className="so-cal" data-calendar={month}>
      <div className="so-cal-head">
        <button className="pm-btn sm ghost" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><Icon name="back" size={14} /></button>
        <b>{first.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</b>
        <button className="pm-btn sm ghost" onClick={() => shift(1)} aria-label="Bulan berikutnya"><Icon name="fwd" size={14} /></button>
      </div>
      <div className="so-cal-legend">{SOCIAL.map((s) => <span key={s.id}><i style={{ background: s.color }} />{s.label}</span>)}</div>
      <div className="so-cal-grid">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => <span key={d} className="so-cal-dow">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = `${month}-${String(i + 1).padStart(2, '0')}`
          const list = byDay[k] ?? []
          return (
            <button key={k} className={'so-cal-day' + (k === today ? ' today' : '') + (sel === k ? ' on' : '') + (list.length ? ' has' : '')} onClick={() => setSel(sel === k ? null : k)} data-day={k} data-count={list.length}>
              <span>{i + 1}</span>
              <span className="so-cal-dots">
                {list.slice(0, 4).map((x) => <i key={x.id} style={{ background: social(x.platform).color, opacity: x.status === 'cancelled' ? 0.3 : 1 }} title={social(x.platform).label} />)}
              </span>
            </button>
          )
        })}
      </div>
      {sel && (
        <div className="so-cal-sel" data-day-list={sel}>
          <b>{new Date(sel + 'T00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
          {!selList.length && <small className="pm-muted">Tidak ada posting di hari ini.</small>}
          {selList.sort((a, b) => a.scheduledAt! - b.scheduledAt!).map((x) => (
            <button key={x.id} className="so-post-row" style={{ ['--c' as string]: social(x.platform).color }} onClick={() => pm.set({ postView: { mode: 'queue', id: x.id } })}>
              <b>{new Date(x.scheduledAt!).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · {social(x.platform).label}</b>
              <span>{x.projectName} · {x.account}</span>
              <PostBadge status={x.status} />
            </button>
          ))}
        </div>
      )}
      {unscheduled.length > 0 && (
        <div className="so-cal-sel">
          <b>Belum dijadwalkan ({unscheduled.length})</b>
          {unscheduled.map((x) => (
            <button key={x.id} className="so-post-row" style={{ ['--c' as string]: social(x.platform).color }} onClick={() => pm.set({ postView: { mode: 'queue', id: x.id } })}>
              <b>{social(x.platform).label}</b><span>{x.projectName}</span><PostBadge status={x.status} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Accounts() {
  const accounts = usePM((s) => s.accounts)
  const [draft, setDraft] = useState<Record<string, string>>({})
  return (
    <div className="so-accounts" data-accounts>
      <div className="pm-note">
        <Icon name="lock" size={13} /> Aplikasi ini <b>tidak pernah meminta atau menyimpan password</b> media sosial. Unggah otomatis hanya lewat API resmi + OAuth melalui server perantara.
        <b>YouTube</b> diunggah oleh Claude memakai OAuth yang Anda simpan di environment Claude (bukan di halaman ini) – ikuti panduan di bawah. Instagram & TikTok belum tersambung: posting tetap bisa disiapkan, disetujui, lalu diunggah manual.
      </div>
      {SOCIAL.map((s) => {
        const st = publisherStatus(s.id)
        const cur = accounts[s.id]?.handle ?? ''
        const val = draft[s.id] ?? cur
        return (
          <section key={s.id} className="so-acc" style={{ ['--c' as string]: s.color }} data-account={s.id} data-conn={st.state}>
            <div className="so-acc-head">
              <b>{s.label}</b>
              <span data-conn-label={st.state}><ConnBadge platform={s.id} /></span>
            </div>
            <small className="pm-muted">{s.api} · {st.detail}</small>
            <div className="pm-row">
              <input value={val} onChange={(e) => setDraft({ ...draft, [s.id]: e.target.value })} placeholder={s.id === 'youtube' ? 'Nama kanal tujuan' : '@akun tujuan'} autoComplete="off" aria-label={`Akun tujuan ${s.label}`} data-account-input={s.id} />
              <button className="pm-btn sm" disabled={val.trim() === cur} onClick={() => act(() => saveAccount(s.id, val))} data-save-account={s.id}>Simpan</button>
            </div>
            {s.id === 'youtube' && (
              <button className="pm-btn sm" onClick={() => copyText(youtubeCommand(ARTIFACT_SLUG))} data-yt-check><Icon name="copy" size={13} /> Salin perintah "Cek koneksi YouTube"</button>
            )}
            <ConnectGuide p={s.id} open={s.id === 'youtube' && st.state !== 'ready'} />
          </section>
        )
      })}
    </div>
  )
}

/** STEP 12 – tab Publikasi: antrean persetujuan, kalender konten, akun & API */
export function Publishing() {
  const view = usePM((s) => s.postView)
  const post = usePM((s) => (view.id ? s.posts.find((x) => x.id === view.id) ?? null : null))
  const waiting = usePM((s) => s.posts.filter((x) => x.status === 'pending' || x.status === 'revise').length)
  return (
    <div className="so-pub" data-publishing>
      <div className="pm-choices so-subtabs">
        <button className={'pm-choice' + (view.mode === 'queue' ? ' on' : '')} onClick={() => pm.set({ postView: { mode: 'queue' } })} data-pview="queue">
          <Icon name="check" size={14} /> Persetujuan{waiting ? ` (${waiting})` : ''}
        </button>
        <button className={'pm-choice' + (view.mode === 'calendar' ? ' on' : '')} onClick={() => pm.set({ postView: { mode: 'calendar' } })} data-pview="calendar">
          <Icon name="calendar" size={14} /> Kalender
        </button>
        <button className={'pm-choice' + (view.mode === 'accounts' ? ' on' : '')} onClick={() => pm.set({ postView: { mode: 'accounts' } })} data-pview="accounts">
          <Icon name="user" size={14} /> Akun & API
        </button>
      </div>
      {view.mode === 'queue' && view.id ? (post ? <PostDetail x={post} /> : <div className="pm-empty">Posting tidak ditemukan.</div>) : view.mode === 'calendar' ? <Calendar /> : view.mode === 'accounts' ? <Accounts /> : <Queue />}
    </div>
  )
}
