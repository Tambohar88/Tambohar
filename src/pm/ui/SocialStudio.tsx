import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { referenceVersion } from '../ai/prompt'
import { approve, createPosts, notify, openPublish, reopenTask, restoreVersion, runDept, saveSocialPack, stopDept, usePM, type PostDraft } from '../pmStore'
import { fromLocalInput, LIMITS, POST_STATUS, social, socialOf, toLocalInput, YT_CATEGORIES, ytAspect, ytCategory, fmtWhen } from '../social/catalog'
import { checkContent, contentFromPack, normTags, SECTION_LABEL, type PackIssue } from '../social/pack'
import { publisherStatus } from '../social/publish'
import type { SocialPack, SocialPlatform, SocialSection, ThumbnailIdea } from '../social/types'
import { bestVideo, videoOptions } from '../social/videos'
import type { DeptId, Project, ResultDoc, ResultVersion, Task } from '../types'
import { aiUsable, type useAIStatus } from './common'
import { copyText } from './ProdShared'

type AI = ReturnType<typeof useAIStatus>

const QUICK = ['Judul lebih memancing rasa ingin tahu (tanpa clickbait)', 'Caption lebih santai', 'Hashtag lebih spesifik niche', 'Persingkat caption TikTok', 'Tambahkan ajakan komentar']

export function Counter({ n, max, warn }: { n: number; max: number; warn?: number }) {
  const cls = n > max ? 'err' : warn && n > warn ? 'warn' : ''
  return <small className={'so-count ' + cls} data-count={n}>{n}/{max}</small>
}

/** status koneksi API platform – ditulis jelas CONNECTED / NOT CONNECTED */
export function ConnBadge({ platform }: { platform: SocialPlatform }) {
  const st = publisherStatus(platform)
  const on = st.state === 'ready'
  return <span className={'so-conn ' + (on ? 'ok' : 'off')} title={st.detail} data-conn-badge={on ? 'connected' : 'not-connected'}>{on ? 'CONNECTED' : 'NOT CONNECTED'}</span>
}

export function Issues({ list }: { list: PackIssue[] }) {
  if (!list.length) return <div className="so-ok"><Icon name="check" size={13} /> Sesuai batas resmi platform</div>
  return (
    <ul className="so-issues">
      {list.map((x, i) => (
        <li key={i} className={x.level} data-issue={x.level}>{x.text}</li>
      ))}
    </ul>
  )
}

function Tags({ tags }: { tags: string[] }) {
  return <div className="so-tags">{tags.map((t) => <span key={t}>{t}</span>)}</div>
}

function Thumb({ t, i }: { t: ThumbnailIdea; i: number }) {
  return (
    <div className="so-thumb" data-thumb={i}>
      <div className="so-thumb-art" aria-hidden><b>{t.textOverlay || '—'}</b></div>
      <div>
        <b>{i + 1}. {t.concept}</b>
        <small>Komposisi: {t.composition}</small>
        <code className="so-prompt">{t.imagePrompt}</code>
        <button className="pm-btn sm ghost" onClick={() => copyText(t.imagePrompt, 'Prompt gambar disalin')}><Icon name="copy" size={13} /> Salin prompt</button>
      </div>
    </div>
  )
}

/** tampilan paket per platform + pemeriksaan batas */
function PackView({ pack, plats }: { pack: SocialPack; plats: SocialPlatform[] }) {
  const yt = contentFromPack(pack, 'youtube')
  const ig = contentFromPack(pack, 'instagram')
  const tt = contentFromPack(pack, 'tiktok')
  return (
    <div className="so-pack" data-social-pack>
      <div className="so-cat" data-category>
        <span><small>Kategori konten</small><b>{pack.category.primary || '—'}</b>{pack.category.secondary && <em> / {pack.category.secondary}</em>}</span>
        <span><small>Audiens</small><b>{pack.category.audience || '—'}</b></span>
        <span><small>Kategori YouTube</small><b>{ytCategory(pack.youtube.categoryId)?.label ?? '—'}</b></span>
      </div>
      {plats.includes('youtube') && (
        <section className="so-plat" style={{ ['--c' as string]: social('youtube').color }} data-plat="youtube">
          <h5>YouTube</h5>
          <div className="so-titles">
            {pack.youtube.titles.map((t, i) => (
              <div key={i} className={'so-title' + (i === pack.youtube.pick ? ' on' : '')} data-title={i}>
                <span>{i === pack.youtube.pick && <Icon name="check" size={12} />} {t}</span>
                <Counter n={t.length} max={LIMITS.ytTitle} warn={70} />
              </div>
            ))}
          </div>
          <div className="so-field-head"><b>Deskripsi</b><Counter n={pack.youtube.description.length} max={LIMITS.ytDescription} /></div>
          <pre className="so-text">{pack.youtube.description}</pre>
          <div className="so-field-head"><b>Tag</b><Counter n={pack.youtube.tags.join(',').length} max={LIMITS.ytTagsChars} /></div>
          <Tags tags={pack.youtube.tags} />
          <Issues list={checkContent('youtube', yt)} />
          <div className="pm-row">
            <button className="pm-btn sm ghost" onClick={() => copyText(yt.title ?? '', 'Judul disalin')}><Icon name="copy" size={13} /> Judul</button>
            <button className="pm-btn sm ghost" onClick={() => copyText(yt.description ?? '', 'Deskripsi disalin')}><Icon name="copy" size={13} /> Deskripsi</button>
            <button className="pm-btn sm ghost" onClick={() => copyText((yt.tags ?? []).join(', '), 'Tag disalin')}><Icon name="copy" size={13} /> Tag</button>
          </div>
        </section>
      )}
      {(['instagram', 'tiktok'] as const).filter((x) => plats.includes(x)).map((pl) => {
        const c = pl === 'instagram' ? ig : tt
        const src = pl === 'instagram' ? pack.instagram : pack.tiktok
        const full = [c.caption, c.hashtags.join(' ')].filter(Boolean).join('\n\n')
        return (
          <section key={pl} className="so-plat" style={{ ['--c' as string]: social(pl).color }} data-plat={pl}>
            <h5>Caption {social(pl).label}</h5>
            <div className="so-field-head"><b>Caption + hashtag</b><Counter n={full.length} max={pl === 'instagram' ? LIMITS.igCaption : LIMITS.ttCaption} warn={pl === 'tiktok' ? 150 : undefined} /></div>
            <pre className="so-text">{src.caption}</pre>
            <div className="so-field-head"><b>Hashtag ({src.hashtags.length})</b></div>
            <Tags tags={src.hashtags} />
            <Issues list={checkContent(pl, c)} />
            <button className="pm-btn sm ghost" onClick={() => copyText(full, 'Caption + hashtag disalin')}><Icon name="copy" size={13} /> Salin caption + hashtag</button>
          </section>
        )
      })}
      <section className="so-plat" style={{ ['--c' as string]: '#ffb03c' }} data-plat="thumbnails">
        <h5>Ide thumbnail</h5>
        {pack.thumbnails.map((t, i) => <Thumb key={i} t={t} i={i} />)}
        {!pack.thumbnails.length && <small className="pm-muted">Belum ada ide thumbnail.</small>}
      </section>
      {pack.scheduleTips.length > 0 && (
        <div className="so-tips"><b>Saran waktu unggah</b> <small>(panduan umum – sesuaikan dengan analitik akun)</small>
          <ul>{pack.scheduleTips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

const lines = (s: string) => s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean)

/** edit paket per bagian → versi baru */
function PackEditor({ initial, onCancel, onSave }: { initial: SocialPack; onCancel: () => void; onSave: (p: SocialPack, note: string) => Promise<void> }) {
  const [p, setP] = useState<SocialPack>(() => JSON.parse(JSON.stringify(initial)))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (fn: (x: SocialPack) => void) => setP((cur) => { const x = JSON.parse(JSON.stringify(cur)) as SocialPack; fn(x); return x })
  return (
    <div className="pm-editor so-editor" data-social-editor>
      <h5>YouTube</h5>
      {p.youtube.titles.map((t, i) => (
        <label key={i} className="pm-field so-radio">
          <span>
            <input type="radio" name="yt-pick" checked={p.youtube.pick === i} onChange={() => set((x) => (x.youtube.pick = i))} aria-label={`Pilih judul ${i + 1}`} /> Judul {i + 1} <Counter n={t.length} max={LIMITS.ytTitle} warn={70} />
          </span>
          <input value={t} onChange={(e) => set((x) => (x.youtube.titles[i] = e.target.value))} data-edit-title={i} />
        </label>
      ))}
      <label className="pm-field"><span>Deskripsi <Counter n={p.youtube.description.length} max={LIMITS.ytDescription} /></span>
        <textarea rows={6} value={p.youtube.description} onChange={(e) => set((x) => (x.youtube.description = e.target.value))} data-edit-desc />
      </label>
      <label className="pm-field"><span>Tag (pisahkan koma)</span>
        <input defaultValue={p.youtube.tags.join(', ')} onChange={(e) => set((x) => (x.youtube.tags = lines(e.target.value)))} />
      </label>
      <label className="pm-field"><span>Kategori YouTube</span>
        <select value={p.youtube.categoryId} onChange={(e) => set((x) => (x.youtube.categoryId = Number(e.target.value)))}>
          {YT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
      {(['instagram', 'tiktok'] as const).map((pl) => (
        <div key={pl}>
          <h5>{social(pl).label}</h5>
          <label className="pm-field"><span>Caption <Counter n={p[pl].caption.length} max={pl === 'instagram' ? LIMITS.igCaption : LIMITS.ttCaption} warn={pl === 'tiktok' ? 150 : undefined} /></span>
            <textarea rows={4} value={p[pl].caption} onChange={(e) => set((x) => (x[pl].caption = e.target.value))} data-edit-caption={pl} />
          </label>
          <label className="pm-field"><span>Hashtag (spasi/koma)</span>
            <input defaultValue={p[pl].hashtags.join(' ')} onChange={(e) => set((x) => (x[pl].hashtags = normTags(e.target.value.split(/[\s,]+/))))} />
          </label>
        </div>
      ))}
      <h5>Kategori konten</h5>
      <div className="so-grid3">
        <label className="pm-field"><span>Utama</span><input value={p.category.primary} onChange={(e) => set((x) => (x.category.primary = e.target.value))} /></label>
        <label className="pm-field"><span>Sekunder</span><input value={p.category.secondary} onChange={(e) => set((x) => (x.category.secondary = e.target.value))} /></label>
        <label className="pm-field"><span>Audiens</span><input value={p.category.audience} onChange={(e) => set((x) => (x.category.audience = e.target.value))} /></label>
      </div>
      <label className="pm-field"><span>Catatan (opsional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang diubah?" /></label>
      <div className="pm-row">
        <button className="pm-btn" onClick={onCancel}>Batal</button>
        <button className="pm-btn primary" disabled={busy} onClick={async () => { setBusy(true); try { await onSave(p, note) } catch (e) { notify((e as Error).message, 'err') } finally { setBusy(false) } }} data-save-pack>
          Simpan versi
        </button>
      </div>
    </div>
  )
}

const tomorrow19 = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(19, 0, 0, 0)
  return d.getTime()
}

/** rencana posting dari paket → MENUNGGU PERSETUJUAN (tidak mengunggah apa pun) */
function PostPlanner({ project, pack, packV, onDone }: { project: Project; pack: SocialPack; packV: number; onDone: () => void }) {
  const plats = socialOf(project)
  const jobs = usePM((s) => s.production)
  const accounts = usePM((s) => s.accounts)
  const opts = useMemo(() => videoOptions(jobs, project.id), [jobs, project.id])
  const aspectOf = (pl: SocialPlatform) => (pl === 'youtube' ? ytAspect(project) : '9:16')
  const [rows, setRows] = useState(() =>
    Object.fromEntries(plats.map((pl, i) => [pl, {
      on: true,
      account: accounts[pl]?.handle ?? '',
      video: bestVideo(opts, aspectOf(pl))?.key ?? '',
      when: toLocalInput(tomorrow19() + i * 60 * 60_000),
      privacy: pl === 'youtube' ? 'private' : 'public',
    }])) as Record<SocialPlatform, { on: boolean; account: string; video: string; when: string; privacy: 'public' | 'unlisted' | 'private' }>,
  )
  const [busy, setBusy] = useState(false)
  const upd = (pl: SocialPlatform, patch: Partial<(typeof rows)[SocialPlatform]>) => setRows((r) => ({ ...r, [pl]: { ...r[pl], ...patch } }))
  const chosen = plats.filter((pl) => rows[pl].on)
  const missing = chosen.filter((pl) => !rows[pl].account.trim() || !rows[pl].video)
  const submit = async () => {
    setBusy(true)
    try {
      const drafts: PostDraft[] = chosen.map((pl) => ({
        platform: pl,
        account: rows[pl].account,
        media: opts.find((o) => o.key === rows[pl].video)?.media ?? null,
        scheduledAt: fromLocalInput(rows[pl].when),
        privacy: rows[pl].privacy,
      }))
      await createPosts(project.id, pack, packV, drafts)
      onDone()
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="pm-editor so-planner" data-post-planner>
      <h5>Siapkan publikasi (paket v{packV})</h5>
      <small className="pm-muted">Posting dibuat berstatus <b>Menunggu persetujuan</b>. Tidak ada yang diunggah sebelum Anda menekan APPROVE di pratinjau.</small>
      {!opts.length && <div className="pm-error warn">Belum ada video MP4 hasil render. Render video di tugas Editing (Studio Video) dulu.</div>}
      {plats.map((pl) => {
        const r = rows[pl]
        const vids = opts
        return (
          <fieldset key={pl} className={'so-prow' + (r.on ? '' : ' off')} style={{ ['--c' as string]: social(pl).color }} data-plan={pl}>
            <legend>
              <label><input type="checkbox" checked={r.on} onChange={(e) => upd(pl, { on: e.target.checked })} /> {social(pl).label}</label>
              <ConnBadge platform={pl} />
            </legend>
            {r.on && (
              <>
                <label className="pm-field"><span>Akun tujuan (nama/handle – bukan password)</span>
                  <input value={r.account} onChange={(e) => upd(pl, { account: e.target.value })} placeholder={pl === 'youtube' ? 'Nama kanal' : '@akun'} autoComplete="off" data-plan-account={pl} />
                </label>
                <label className="pm-field"><span>Video ({aspectOf(pl)} disarankan)</span>
                  <select value={r.video} onChange={(e) => upd(pl, { video: e.target.value })} data-plan-video={pl}>
                    <option value="">— pilih video —</option>
                    {vids.map((o) => (
                      <option key={o.key} value={o.key}>{o.label}{o.ownProject ? '' : ' (proyek lain)'}{o.media.aspect !== aspectOf(pl) ? ' · rasio tidak ideal' : ''}</option>
                    ))}
                  </select>
                </label>
                <div className="so-grid2">
                  <label className="pm-field"><span>Jadwal publikasi</span>
                    <input type="datetime-local" value={r.when} onChange={(e) => upd(pl, { when: e.target.value })} data-plan-when={pl} />
                  </label>
                  <label className="pm-field"><span>Privasi</span>
                    <select value={r.privacy} onChange={(e) => upd(pl, { privacy: e.target.value as 'public' })}>
                      <option value="public">Publik</option>
                      {pl === 'youtube' && <option value="unlisted">Tidak publik (unlisted)</option>}
                      <option value="private">Privat</option>
                    </select>
                  </label>
                </div>
              </>
            )}
          </fieldset>
        )
      })}
      {missing.length > 0 && <small className="pm-muted">Lengkapi akun tujuan & video untuk: {missing.map((x) => social(x).label).join(', ')} (bisa juga dilengkapi nanti sebelum APPROVE).</small>}
      <div className="pm-row">
        <button className="pm-btn" onClick={onDone}>Batal</button>
        <button className="pm-btn primary" disabled={busy || !chosen.length} onClick={submit} data-create-posts>
          <Icon name="send" size={14} /> Buat {chosen.length} posting → antrean persetujuan
        </button>
      </div>
    </div>
  )
}

/** STEP 12 – Departemen Publikasi untuk YouTube / Instagram / TikTok */
export function SocialStudio({ project, task, doc, results, ai, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; results: Partial<Record<DeptId, ResultDoc>>; ai: AI; onOpenDept?: (d: DeptId) => void }) {
  const job = usePM((s) => s.running[project.id + ':publikasi'])
  const resultsLoaded = usePM((s) => s.resultsLoaded)
  const allPosts = usePM((s) => s.posts)
  const posts = useMemo(() => allPosts.filter((x) => x.projectId === project.id), [allPosts, project.id])
  const plats = socialOf(project)
  const versions = doc?.versions ?? []
  const latest = versions[versions.length - 1]
  const [viewV, setViewV] = useState<number | null>(null)
  const [mode, setMode] = useState<'view' | 'revise' | 'edit' | 'text' | 'plan'>('view')
  const [note, setNote] = useState('')
  const [section, setSection] = useState<SocialSection>('all')
  const [busy, setBusy] = useState(false)
  useEffect(() => setViewV(null), [latest?.v])
  const shown: ResultVersion | undefined = versions.find((v) => v.v === viewV) ?? latest
  const locked = !!project.completedAt
  const canAI = aiUsable(ai) && !job && !locked
  const naskah = referenceVersion(project, results.naskah)
  const naskahOk = project.tasks.find((t) => t.dept === 'naskah')?.approvedV != null
  const approvedPack = versions.find((v) => v.v === task.approvedV && v.social)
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
  const sections: SocialSection[] = ['all', ...plats, 'thumbnails']

  return (
    <div className="so" data-social-studio>
      <div className={'sc-source ' + (naskah ? (naskahOk ? 'ok' : 'warn') : 'err')} data-naskah-ref={naskah ? (naskahOk ? 'approved' : 'draft') : 'none'}>
        <Icon name="edit" size={14} />
        {naskah ? <span>Bahan: Naskah v{naskah.v} {naskahOk ? '(disetujui)' : '(draf)'} + hasil Riset · platform: {plats.map((x) => social(x).label).join(', ')}</span>
          : <span>Belum ada naskah – paket akan dibuat dari brief saja. Sebaiknya selesaikan Naskah dulu.</span>}
      </div>

      {job ? (
        <div className="pm-result live" data-social-live>
          <div className="pm-result-meta">
            <span className="pm-live-dot" /> {job.revision ? 'Claude merevisi paket media sosial…' : 'Claude menyusun paket media sosial…'} {job.text.length} karakter
            <button className="pm-btn sm" onClick={() => stopDept(project.id, 'publikasi')}><Icon name="stop" size={14} /> Hentikan</button>
          </div>
        </div>
      ) : shown ? (
        <div className="pm-result">
          {versions.length > 1 && (
            <div className="pm-versions" role="tablist" aria-label="Versi paket">
              {versions.map((v) => (
                <button key={v.v} className={'pm-ver' + (v.v === shown.v ? ' on' : '') + (v.v === task.approvedV ? ' ok' : '')} onClick={() => setViewV(v.v)} title={v.note ?? ''}>
                  v{v.v}{v.v === task.approvedV && <Icon name="check" size={12} />}
                </button>
              ))}
            </div>
          )}
          <div className="pm-result-meta">
            <span>v{shown.v} · {shown.source === 'manual' ? 'Diedit manual' : shown.model ?? 'Claude'} · {new Date(shown.createdAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            <span className="pm-row">
              <button className="pm-btn sm ghost" onClick={() => setMode(mode === 'text' ? 'view' : 'text')} aria-pressed={mode === 'text'}>{mode === 'text' ? 'Tampilan paket' : 'Teks lengkap'}</button>
              <button className="pm-btn sm ghost" onClick={() => copyText(shown.text, 'Paket disalin')}><Icon name="copy" size={14} /> Salin</button>
            </span>
          </div>
          {shown.note && <div className="pm-note">Catatan revisi: {shown.note}</div>}
          {shown.socialError && <div className="pm-error warn">{shown.socialError}</div>}
          {shown.social && mode !== 'text' ? <PackView pack={shown.social} plats={plats} /> : <pre className="pm-text">{shown.text}</pre>}
        </div>
      ) : (
        <div className="pm-empty sm">{resultsLoaded ? 'Belum ada paket. Minta Claude membuat judul, deskripsi, caption, hashtag, ide thumbnail & kategori.' : 'Memuat…'}</div>
      )}

      {mode === 'revise' && !job && (
        <div className="pm-editor" data-social-revise>
          <div className="pm-field">
            <span>Bagian yang direvisi</span>
            <div className="pm-choices">
              {sections.map((k) => (
                <button key={k} type="button" className={'pm-choice sm' + (section === k ? ' on' : '')} aria-pressed={section === k} onClick={() => setSection(k)} data-ssection={k}>{SECTION_LABEL[k]}</button>
              ))}
            </div>
          </div>
          <div className="pm-choices sc-quick">
            {QUICK.map((q) => <button key={q} type="button" className="pm-choice sm" onClick={() => setNote(note ? note + '; ' + q : q)}>+ {q}</button>)}
          </div>
          <label className="pm-field"><span>Catatan revisi untuk Claude</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. judul kurang menarik, caption IG terlalu panjang…" />
          </label>
          <div className="pm-row">
            <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
            <button className="pm-btn primary" disabled={!note.trim() || !canAI} onClick={() => (runDept(project.id, 'publikasi', note.trim(), section), setNote(''), setSection('all'), setMode('view'))} data-send-social-revise>
              <Icon name="revise" size={14} /> Kirim revisi ke Claude
            </button>
          </div>
        </div>
      )}

      {mode === 'edit' && !job && shown?.social && (
        <PackEditor initial={shown.social} onCancel={() => setMode('view')} onSave={async (p, n) => { await saveSocialPack(project.id, p, n); setMode('view') }} />
      )}

      {mode === 'plan' && approvedPack?.social && (
        <PostPlanner project={project} pack={approvedPack.social} packV={approvedPack.v} onDone={() => setMode('view')} />
      )}

      {(mode === 'view' || mode === 'text') && !job && !locked && (
        <div className="pm-actions">
          {!versions.length ? (
            <button className="pm-btn primary" disabled={!canAI} onClick={() => runDept(project.id, 'publikasi')} title={aiUsable(ai) ? '' : ai.detail} data-make-pack>
              <Icon name="play" size={14} /> Buat paket media sosial (Claude)
            </button>
          ) : (
            <>
              {task.status !== 'approved' && shown && (
                <button className="pm-btn ok" disabled={busy} onClick={() => act(() => approve(project.id, 'publikasi', shown.v))}><Icon name="check" size={14} /> Setujui v{shown.v}</button>
              )}
              {task.status === 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => reopenTask(project.id, 'publikasi'))}>Buka lagi untuk revisi</button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI} onClick={() => setMode('revise')}><Icon name="revise" size={14} /> Revisi</button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI} onClick={() => runDept(project.id, 'publikasi')}><Icon name="play" size={14} /> Buat ulang</button>
              )}
              {shown && shown.v !== latest?.v && task.status !== 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => restoreVersion(project.id, 'publikasi', shown.v))}><Icon name="history" size={14} /> Pulihkan v{shown.v}</button>
              )}
              {task.status !== 'approved' && shown?.social && (
                <button className="pm-btn ghost" onClick={() => setMode('edit')} data-edit-pack><Icon name="edit" size={14} /> Edit manual</button>
              )}
            </>
          )}
        </div>
      )}

      <section className="so-posts" data-project-posts>
        <h5>Publikasi & persetujuan</h5>
        {approvedPack ? (
          mode !== 'plan' && (
            <button className="pm-btn primary" onClick={() => setMode('plan')} disabled={locked} data-open-planner>
              <Icon name="calendar" size={14} /> Siapkan publikasi & jadwal
            </button>
          )
        ) : (
          <small className="pm-muted">Setujui paket media sosial dulu, lalu siapkan posting per platform (akun tujuan, video, jadwal).</small>
        )}
        {posts.map((x) => (
          <button key={x.id} className="so-post-row" style={{ ['--c' as string]: social(x.platform).color }} onClick={() => openPublish({ mode: 'queue', id: x.id })} data-post-row={x.id}>
            <b>{social(x.platform).label}</b>
            <span>{x.account || '(akun belum diisi)'} · {fmtWhen(x.scheduledAt)}</span>
            <i className="so-status" style={{ ['--s' as string]: POST_STATUS[x.status].color }}>{POST_STATUS[x.status].label}</i>
          </button>
        ))}
        {posts.length > 0 && (
          <button className="pm-btn sm ghost" onClick={() => openPublish({ mode: 'calendar' })}><Icon name="calendar" size={13} /> Kalender konten</button>
        )}
        {onOpenDept && project.tasks.some((t) => t.dept === 'editing') && (
          <button className="pm-btn sm ghost" onClick={() => onOpenDept('editing')}><Icon name="film" size={13} /> Studio Video (render MP4)</button>
        )}
      </section>
    </div>
  )
}
