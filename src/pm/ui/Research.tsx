import { useMemo, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { ARTIFACT_SLUG, CATEGORIES, category, CLAIM_META, PROTOCOL_URL, RELIABILITY, RESEARCH_STATUS, SOURCE_TYPE } from '../research/catalog'
import type { ResearchCategory, ResearchRequest } from '../research/types'
import { hostOf, isHttpsUrl, normalizeResult } from '../research/validate'
import { timeAgo } from '../catalog'
import { HematToggle } from './ProdShared'
import { isHemat, HEMAT_PREFIX, hematTail, useHemat } from '../tokenMode'
import { createResearch, deleteResearch, forwardResearch, notify, openProject, pm, requeueResearch, usePM } from '../pmStore'

/** perintah singkat yang disalin pengguna ke chat Claude (Claude di percakapan yang benar-benar mencari di web) */
export const researchCommand = (r?: ResearchRequest) => {
  const what = r ? `dokumen research/${r.id} ("${r.topic}")` : 'semua dokumen research berstatus queued (sekaligus)'
  if (isHemat()) return `${HEMAT_PREFIX}Jalankan riset NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, ${what}. ${hematTail()}`
  return r
    ? `Jalankan riset NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, dokumen research/${r.id} ("${r.topic}"). Ikuti protokol ${PROTOCOL_URL}`
    : `Jalankan riset NEO AI STUDIO: artifact ${ARTIFACT_SLUG}, semua dokumen research berstatus queued. Ikuti protokol ${PROTOCOL_URL}`
}

async function copyText(t: string, ok = 'Perintah disalin – tempel di chat Claude') {
  try {
    await navigator.clipboard.writeText(t)
    notify(ok)
  } catch {
    notify('Tidak bisa menyalin di browser ini', 'err')
  }
}

export function ResearchBadge({ status }: { status: ResearchRequest['status'] }) {
  const m = RESEARCH_STATUS[status]
  return (
    <span className="pm-badge" style={{ ['--c' as string]: m.color }} data-rstatus={status}>
      {m.label}
    </span>
  )
}

function HowItWorks({ compact }: { compact?: boolean }) {
  return (
    <div className="rs-how">
      <b><Icon name="search" size={15} /> Mesin riset: Claude + pencarian web sungguhan</b>
      {!compact && (
        <ol>
          <li>Buat permintaan riset di sini (tersimpan di database cloud Anda).</li>
          <li>Salin perintahnya lalu kirim ke Claude di chat (Claude Code) – atau cukup tulis <i>"jalankan riset NEO"</i>.</li>
          <li>Claude mencari di web, membandingkan sumber, memisahkan fakta/dugaan/legenda/opini, lalu menulis hasil ke sini lengkap dengan tautan.</li>
          <li>Teruskan hasil ke proyek → setujui di tugas Riset → otomatis dipakai departemen Naskah (Scriptwriting).</li>
        </ol>
      )}
      <small>Claude di dalam aplikasi tidak punya akses internet, jadi riset tidak pernah dikarang oleh aplikasi. Sumber tanpa tautan https otomatis dibuang.</small>
    </div>
  )
}

function ResearchList() {
  useHemat()
  const items = usePM((s) => s.research)
  const repoState = usePM((s) => s.repoState)
  const queued = items.filter((r) => r.status === 'queued').length
  return (
    <div className="rs">
      <HowItWorks />
      <div className="pm-toolbar">
        <span className="pm-muted">{items.length} riset · {queued} menunggu Claude</span>
        <span className="rs-grow" />
        <HematToggle what="riset" />
        {queued > 0 && (
          <button className="pm-btn" onClick={() => copyText(researchCommand())}>
            <Icon name="copy" size={15} /> Salin perintah ({queued})
          </button>
        )}
        <button className="pm-btn primary" onClick={() => pm.set({ researchView: { mode: 'create' } })} disabled={repoState === 'connecting' || repoState === 'error'}>
          <Icon name="plus" size={16} /> Riset Baru
        </button>
      </div>
      {repoState === 'ready' && items.length === 0 && (
        <div className="pm-empty">
          <b>Belum ada riset.</b>
          <span>Mulai riset sejarah Indonesia, misteri & legenda, teknologi, fakta unik, atau berita terbaru.</span>
        </div>
      )}
      <div className="pm-grid">
        {items.map((r) => {
          const c = category(r.category)
          const n = r.result?.sources?.length ?? 0
          return (
            <button key={r.id} className="pm-card rs-card" style={{ ['--c' as string]: c.color }} onClick={() => pm.set({ researchView: { mode: 'detail', id: r.id } })} data-research={r.id}>
              <div className="pm-card-top">
                <b className="pm-card-name">{r.topic}</b>
                <ResearchBadge status={r.status} />
              </div>
              <div className="pm-card-meta">
                <span className="rs-cat" style={{ ['--c' as string]: c.color }}>{c.label}</span>
                {r.status === 'done' ? ` · ${n} sumber` : ''}
                {r.forwardedTo?.length ? ' · diteruskan' : ''}
              </div>
              <div className="pm-card-foot">
                <span className="pm-muted">{r.revisionNote && r.status === 'queued' ? 'Riset ulang diminta' : ''}</span>
                <span className="pm-muted">{timeAgo(r.updatedAt)}</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ResearchForm() {
  const projects = usePM((s) => s.projects)
  const prefill = usePM((s) => s.researchView.prefill)
  const [topic, setTopic] = useState(prefill?.topic ?? '')
  const [cat, setCat] = useState<ResearchCategory>(prefill?.category ?? 'sejarah')
  const [questions, setQuestions] = useState(prefill?.questions ?? '')
  const [notes, setNotes] = useState(prefill?.notes ?? '')
  const [projectId, setProjectId] = useState<string | null>(prefill?.projectId ?? null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      await createResearch({ topic, category: cat, questions, notes, projectId })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="pm-form rs">
      <button className="pm-btn ghost sm" onClick={() => pm.set({ researchView: { mode: 'list' } })}>
        <Icon name="back" size={14} /> Daftar riset
      </button>
      <h3>Permintaan riset baru</h3>
      <label className="pm-field">
        <span>Topik riset *</span>
        <input name="topic" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} placeholder="mis. Asal-usul Candi Borobudur" />
      </label>
      <div className="pm-field">
        <span>Kategori</span>
        <div className="pm-choices">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={'pm-choice sm' + (cat === c.id ? ' on' : '')} style={{ ['--c' as string]: c.color }} onClick={() => setCat(c.id)} data-cat={c.id} aria-pressed={cat === c.id}>
              <Icon name={c.icon} size={14} /> {c.label}
            </button>
          ))}
        </div>
        <small className="pm-muted">{category(cat).guide}</small>
      </div>
      <label className="pm-field">
        <span>Pertanyaan spesifik (opsional, satu per baris)</span>
        <textarea name="questions" rows={3} value={questions} onChange={(e) => setQuestions(e.target.value)} placeholder={'Siapa yang membangun?\nKapan ditemukan kembali?'} />
      </label>
      <label className="pm-field">
        <span>Catatan untuk peneliti (opsional)</span>
        <textarea name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="mis. fokus untuk video pendek 60 detik, hindari sumber blog" />
      </label>
      <label className="pm-field">
        <span>Hubungkan ke proyek (opsional)</span>
        <select name="project" value={projectId ?? ''} onChange={(e) => setProjectId(e.target.value || null)}>
          <option value="">— Tidak dihubungkan —</option>
          {projects.filter((p) => !p.completedAt).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </label>
      {err && <div className="pm-error">{err}</div>}
      <div className="pm-row">
        <button className="pm-btn" onClick={() => pm.set({ researchView: { mode: 'list' } })}>Batal</button>
        <button className="pm-btn primary" disabled={!topic.trim() || busy} onClick={submit}>
          <Icon name="search" size={15} /> Buat permintaan riset
        </button>
      </div>
    </div>
  )
}

const Refs = ({ ids }: { ids: string[] }) =>
  ids.length ? (
    <span className="rs-refs">
      {ids.map((id) => (
        <a key={id} href={'#src-' + id} onClick={(e) => (e.preventDefault(), document.getElementById('src-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))}>
          {id}
        </a>
      ))}
    </span>
  ) : (
    <span className="rs-refs none">tanpa sumber</span>
  )

function ResearchDetail({ id }: { id: string }) {
  useHemat()
  const r = usePM((s) => s.research.find((x) => x.id === id) ?? null)
  const projects = usePM((s) => s.projects)
  const [target, setTarget] = useState<string>('')
  const [revise, setRevise] = useState(false)
  const [note, setNote] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const [busy, setBusy] = useState(false)
  const res = useMemo(() => (r?.result ? normalizeResult(r.result, r.category) : null), [r?.result, r?.category])
  if (!r)
    return (
      <div className="pm-empty">
        Riset tidak ditemukan.
        <button className="pm-btn" onClick={() => pm.set({ researchView: { mode: 'list' } })}>Kembali</button>
      </div>
    )
  const c = category(r.category)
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
  const open = projects.filter((p) => !p.completedAt)
  const tgt = target || (r.projectId && open.some((p) => p.id === r.projectId) ? r.projectId : open[0]?.id ?? '')
  const stale = r.status === 'running' && Date.now() - (r.startedAt ?? r.updatedAt) > 30 * 60_000

  return (
    <div className="rs rs-detail" data-research-detail={r.id}>
      <button className="pm-btn ghost sm" onClick={() => pm.set({ researchView: { mode: 'list' } })}>
        <Icon name="back" size={14} /> Daftar riset
      </button>
      <div className="rs-head">
        <div>
          <span className="rs-cat" style={{ ['--c' as string]: c.color }}>{c.label}</span>
          <h3>{r.topic}</h3>
          {r.questions.length > 0 && (
            <ul className="rs-q">
              {r.questions.map((q, i) => <li key={i}>{q}</li>)}
            </ul>
          )}
          {r.notes && <small className="pm-muted">Catatan: {r.notes}</small>}
        </div>
        <ResearchBadge status={r.status} />
      </div>

      {(r.status === 'queued' || r.status === 'running') && (
        <div className="rs-wait">
          {r.status === 'queued' ? (
            <>
              <b>Menunggu Claude menjalankan riset web.</b>
              <span>Salin perintah di bawah dan kirim ke Claude di chat. Hasil akan muncul di sini otomatis.</span>
              {r.revisionNote && <span className="pm-note">Catatan riset ulang: {r.revisionNote}</span>}
              <HematToggle what="riset" />
              <code className="rs-cmd">{researchCommand(r)}</code>
              <button className="pm-btn primary" onClick={() => copyText(researchCommand(r))}>
                <Icon name="copy" size={15} /> Salin perintah untuk Claude
              </button>
            </>
          ) : (
            <>
              <b><span className="pm-live-dot" /> {r.worker || 'Claude'} sedang mencari & membandingkan sumber…</b>
              {stale && <span className="pm-error warn">Sudah lebih dari 30 menit tanpa hasil. Anda bisa meminta riset ulang.</span>}
            </>
          )}
        </div>
      )}
      {r.status === 'failed' && <div className="pm-error">Riset gagal: {r.error || 'tanpa keterangan'}</div>}
      {r.status === 'done' && !res && <div className="pm-error">Format hasil riset tidak valid – minta riset ulang.</div>}

      {res && (
        <>
          <div className="rs-meta">
            Diriset {res.method.searchedAt ? new Date(res.method.searchedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-'} · {res.method.engine} · {res.sources.length} sumber · {res.keyFacts.filter((f) => f.verified).length}/{res.keyFacts.length} fakta terverifikasi
          </div>

          {(res.autoWarnings.length > 0 || res.warnings.length > 0) && (
            <section className="rs-sec rs-warn" data-sec="warnings">
              <h4>⚠ Peringatan verifikasi</h4>
              <ul>
                {res.autoWarnings.map((w, i) => <li key={'a' + i} data-auto>{w}</li>)}
                {res.warnings.map((w, i) => <li key={'w' + i}>{w}</li>)}
              </ul>
            </section>
          )}

          <section className="rs-sec" data-sec="summary">
            <h4>Ringkasan penelitian</h4>
            <p className="rs-p">{res.summary || '-'}</p>
          </section>

          <section className="rs-sec" data-sec="facts">
            <h4>Fakta utama</h4>
            <div className="rs-legend">
              {Object.entries(CLAIM_META).map(([k, m]) => (
                <span key={k} className="rs-kind" style={{ ['--c' as string]: m.color }} title={m.desc}>{m.label}</span>
              ))}
            </div>
            <ul className="rs-claims">
              {res.keyFacts.map((f, i) => (
                <li key={i} data-kind={f.kind} data-verified={f.verified}>
                  <span className="rs-kind" style={{ ['--c' as string]: CLAIM_META[f.kind].color }}>{CLAIM_META[f.kind].label}</span>
                  <span className={'rs-ver ' + (f.verified ? 'ok' : 'no')} title={f.verified ? 'Terverifikasi sumber andal' : 'Belum terverifikasi'}>{f.verified ? '✓' : '⚠'}</span>
                  <span className="rs-claim-text">
                    {f.text} <Refs ids={f.sources} />
                    {f.note && <small>{f.note}</small>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {res.timeline.length > 0 && (
            <section className="rs-sec" data-sec="timeline">
              <h4>Kronologi</h4>
              <ol className="rs-timeline">
                {res.timeline.map((t, i) => (
                  <li key={i}>
                    <b>{t.when}</b>
                    <span>
                      {t.event}
                      {t.kind && t.kind !== 'fakta' && <span className="rs-kind sm" style={{ ['--c' as string]: CLAIM_META[t.kind].color }}>{CLAIM_META[t.kind].label}</span>} <Refs ids={t.sources} />
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {res.comparison.length > 0 && (
            <section className="rs-sec" data-sec="comparison">
              <h4>Perbandingan sumber</h4>
              {res.comparison.map((cmp, i) => (
                <div key={i} className="rs-cmp">
                  <b>{cmp.topic} <Refs ids={cmp.sources} /></b>
                  <span><i>Sepakat:</i> {cmp.agree || '-'}</span>
                  <span><i>Berbeda:</i> {cmp.differ || '-'}</span>
                </div>
              ))}
            </section>
          )}

          {res.disputed.length > 0 && (
            <section className="rs-sec" data-sec="disputed">
              <h4>Informasi yang masih diperdebatkan</h4>
              {res.disputed.map((d, i) => (
                <div key={i} className="rs-cmp">
                  <b>{d.claim}</b>
                  {d.views.map((v, j) => (
                    <span key={j}>• {v.view} <Refs ids={v.sources} /></span>
                  ))}
                </div>
              ))}
            </section>
          )}

          {res.angles.length > 0 && (
            <section className="rs-sec" data-sec="angles">
              <h4>Rekomendasi sudut storytelling</h4>
              {res.angles.map((a, i) => (
                <div key={i} className="rs-angle">
                  <b>{i + 1}. {a.title}</b>
                  <span><i>Hook:</i> {a.hook}</span>
                  <span><i>Alasan:</i> {a.why}</span>
                  {a.caution && <span className="warn"><i>Hati-hati:</i> {a.caution}</span>}
                </div>
              ))}
            </section>
          )}

          <section className="rs-sec" data-sec="sources">
            <h4>Sumber referensi</h4>
            <ol className="rs-sources">
              {res.sources.map((s) => (
                <li key={s.id} id={'src-' + s.id} data-src={s.id}>
                  <span className="rs-src-id">{s.id}</span>
                  <span>
                    {isHttpsUrl(s.url) ? (
                      <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.title}</a>
                    ) : (
                      s.title
                    )}
                    <small>
                      {s.publisher} · {hostOf(s.url)}{s.published ? ' · ' + s.published : ''} · {SOURCE_TYPE[s.type]} ·{' '}
                      <span style={{ color: RELIABILITY[s.reliability].color }}>{RELIABILITY[s.reliability].label}</span>
                      {s.note ? ' · ' + s.note : ''}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
            {res.method.queries.length > 0 && <small className="pm-muted">Kata kunci pencarian: {res.method.queries.join(' · ')}</small>}
          </section>

          <section className="rs-sec rs-forward" data-sec="forward">
            <h4>Teruskan ke AI Project Manager</h4>
            {open.length ? (
              <>
                <div className="pm-row">
                  <select value={tgt} onChange={(e) => setTarget(e.target.value)} aria-label="Proyek tujuan">
                    {open.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}{r.forwardedTo?.includes(p.id) ? ' (sudah)' : ''}</option>
                    ))}
                  </select>
                  <button className="pm-btn primary" disabled={!tgt || busy} onClick={() => act(() => forwardResearch(r.id, tgt))} data-forward>
                    <Icon name="projects" size={15} /> Teruskan ke proyek
                  </button>
                </div>
                <small className="pm-muted">Masuk sebagai versi baru di tugas "Riset & Strategi" (status Review). Setelah Anda setujui, hasil ini otomatis menjadi bahan departemen Naskah (Scriptwriting).</small>
                {r.forwardedTo?.length ? (
                  <div className="rs-fwd">
                    {r.forwardedTo.map((pid) => {
                      const p = projects.find((x) => x.id === pid)
                      return p ? (
                        <button key={pid} className="pm-btn sm ghost" onClick={() => openProject(pid)}>
                          Buka "{p.name}" →
                        </button>
                      ) : null
                    })}
                  </div>
                ) : null}
              </>
            ) : (
              <small className="pm-muted">Belum ada proyek aktif. Buat proyek dulu di tab Proyek.</small>
            )}
          </section>
        </>
      )}

      {revise ? (
        <div className="pm-editor">
          <label className="pm-field">
            <span>Apa yang perlu diriset ulang / diperdalam?</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. tambah sumber akademik, cek ulang tahun peristiwa…" autoFocus />
          </label>
          <div className="pm-row">
            <button className="pm-btn" onClick={() => setRevise(false)}>Batal</button>
            <button className="pm-btn primary" disabled={busy} onClick={() => act(async () => { await requeueResearch(r.id, note); setNote(''); setRevise(false) })}>
              <Icon name="revise" size={14} /> Minta riset ulang
            </button>
          </div>
        </div>
      ) : (
        <div className="pm-actions">
          {r.status !== 'queued' && (
            <button className="pm-btn" onClick={() => setRevise(true)} disabled={busy}>
              <Icon name="revise" size={14} /> Minta riset ulang
            </button>
          )}
          {res && (
            <button className="pm-btn ghost" onClick={() => copyText(JSON.stringify(r.result, null, 2), 'Data riset (JSON) disalin')}>
              <Icon name="copy" size={14} /> Salin data
            </button>
          )}
          {confirmDel ? (
            <>
              <span className="pm-muted">Hapus riset ini?</span>
              <button className="pm-btn danger" disabled={busy} onClick={() => act(() => deleteResearch(r.id))}>Ya, hapus</button>
              <button className="pm-btn" onClick={() => setConfirmDel(false)}>Batal</button>
            </>
          ) : (
            <button className="pm-btn ghost danger" onClick={() => setConfirmDel(true)}>
              <Icon name="trash" size={14} /> Hapus
            </button>
          )}
        </div>
      )}
      <HowItWorks compact />
    </div>
  )
}

/** STEP 8 – AI Research Department (dipimpin ORBIT) */
export function Research() {
  const v = usePM((s) => s.researchView)
  if (v.mode === 'create') return <ResearchForm />
  if (v.mode === 'detail' && v.id) return <ResearchDetail id={v.id} />
  return <ResearchList />
}
