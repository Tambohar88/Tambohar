import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { TASK_META } from '../catalog'
import { deptById, DEPT_ORDER } from '../departments'
import { approve, notify, reopenTask, restoreVersion, runDept, saveScript, setScriptSettings, stopDept, usePM } from '../pmStore'
import { CUSTOM_MAX, CUSTOM_MIN, DURATIONS, durationLabel, pace, PACES, settingsOf, style, STYLES } from '../script/catalog'
import { countWords, estimateVO, mmss } from '../script/estimate'
import { checkFacts } from '../script/factcheck'
import { researchRef, SECTION_LABEL, wordBudget } from '../script/prompt'
import type { ScriptDoc, ScriptPart, ScriptSettings, SectionKey, VoEstimate } from '../script/types'
import type { DeptId, Project, ResultDoc, ResultVersion, Task } from '../types'
import { aiUsable, type useAIStatus } from './common'

type AI = ReturnType<typeof useAIStatus>

const QUICK = ['Hook lebih kuat & mengejutkan', 'Bahasa lebih santai', 'Lebih dramatis', 'Persingkat agar pas durasi', 'Perpanjang agar pas durasi', 'CTA lebih jelas']

/** jumlah kata narasi yang sudah ditulis (dari JSON parsial saat Claude masih menulis) */
const liveWords = (raw: string) => {
  let n = 0
  for (const m of raw.matchAll(/"(?:narration|transition)"\s*:\s*"((?:[^"\\]|\\.)*)/g)) n += countWords(m[1])
  return n
}

const emptyPart = (): ScriptPart => ({ narration: '' })
const emptyScript = (): ScriptDoc => ({ title: '', hook: emptyPart(), scenes: [{ title: 'Adegan 1', narration: '' }], climax: emptyPart(), closing: emptyPart(), cta: emptyPart(), factsUsed: [] })

function Settings({ project, s, disabled }: { project: Project; s: ScriptSettings; disabled: boolean }) {
  const [custom, setCustom] = useState(String(Math.round((s.duration === 'custom' ? s.customSec : 180) / 60 * 10) / 10))
  const save = (patch: Partial<ScriptSettings>) => setScriptSettings(project.id, { ...s, ...patch }).catch((e) => notify((e as Error).message, 'err'))
  const applyCustom = (v: string) => {
    setCustom(v)
    const min = Number(v.replace(',', '.'))
    if (min > 0) save({ duration: 'custom', customSec: Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(min * 60))) })
  }
  return (
    <div className="sc-settings" data-script-settings>
      <div className="sc-set-row">
        <span>Gaya</span>
        <div className="pm-choices">
          {STYLES.map((x) => (
            <button key={x.id} type="button" className={'pm-choice sm' + (s.style === x.id ? ' on' : '')} aria-pressed={s.style === x.id} disabled={disabled} onClick={() => save({ style: x.id })} data-style={x.id} title={x.guide}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="sc-set-row">
        <span>Durasi</span>
        <div className="pm-choices">
          {DURATIONS.filter((d) => d.id !== 'custom').map((d) => (
            <button key={d.id} type="button" className={'pm-choice sm' + (s.duration === d.id ? ' on' : '')} aria-pressed={s.duration === d.id} disabled={disabled} onClick={() => save({ duration: d.id })} data-sdur={d.id}>
              {d.label}
            </button>
          ))}
          <label className={'pm-choice sm pm-custom' + (s.duration === 'custom' ? ' on' : '')}>
            Lebih panjang
            <input type="number" inputMode="decimal" min={CUSTOM_MIN / 60} max={CUSTOM_MAX / 60} step={0.5} value={custom} disabled={disabled} onChange={(e) => applyCustom(e.target.value)} onFocus={() => s.duration !== 'custom' && applyCustom(custom)} aria-label="Durasi naskah (menit)" />
            mnt
          </label>
        </div>
      </div>
      <div className="sc-set-row">
        <span>Tempo VO</span>
        <div className="pm-choices">
          {PACES.map((x) => (
            <button key={x.id} type="button" className={'pm-choice sm' + (s.pace === x.id ? ' on' : '')} aria-pressed={s.pace === x.id} disabled={disabled} onClick={() => save({ pace: x.id })} data-pace={x.id} title={x.desc}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <small className="pm-muted">
        {style(s.style).guide} Target {durationLabel(s)} → ± {wordBudget(s).min}–{wordBudget(s).max} kata ucapan ({pace(s.pace).desc}).
      </small>
    </div>
  )
}

function Duration({ e }: { e: VoEstimate }) {
  const t = e.target!
  const max = Math.max(t.max * 1.25, e.seconds * 1.05)
  const color = e.fit === 'pas' ? '#3cf08a' : '#ffb03c'
  return (
    <section className="sc-sec sc-dur" data-ssec="duration" data-fit={e.fit}>
      <h5>7 · Estimasi durasi voice-over</h5>
      <div className="sc-dur-top">
        <b style={{ color }}>{mmss(e.seconds)}</b>
        <span>
          {e.words} kata · {e.wps} kata/detik · target {t.min}–{t.max} dtk →{' '}
          <b style={{ color }}>{e.fit === 'pas' ? 'pas' : e.fit === 'kurang' ? `kurang ± ${t.min - e.seconds} dtk` : `lebih ± ${e.seconds - t.max} dtk`}</b>
        </span>
      </div>
      <div className="sc-bar" aria-hidden>
        <i className="sc-bar-target" style={{ left: (t.min / max) * 100 + '%', width: ((t.max - t.min) / max) * 100 + '%' }} />
        <i className="sc-bar-fill" style={{ width: Math.min(100, (e.seconds / max) * 100) + '%', background: color }} />
      </div>
      <ol className="sc-timeline">
        {e.segments.map((x) => (
          <li key={x.key}>
            <code>{mmss(x.start)}–{mmss(x.end)}</code>
            <span>{x.label}</span>
            <small>{x.words} kata</small>
          </li>
        ))}
      </ol>
    </section>
  )
}

function PartView({ n, label, p, k }: { n: number; label: string; p: ScriptPart; k: string }) {
  return (
    <section className="sc-sec" data-ssec={k}>
      <h5>{n} · {label}</h5>
      <p className="sc-say">{p.narration || '—'}</p>
      {p.onScreen && <small className="sc-meta"><i>Teks layar:</i> {p.onScreen}</small>}
      {p.visual && <small className="sc-meta"><i>Visual:</i> {p.visual}</small>}
    </section>
  )
}

function ScriptView({ sd, e, facts }: { sd: ScriptDoc; e: VoEstimate; facts: ReturnType<typeof checkFacts> }) {
  const warn = facts.filter((f) => f.level === 'warn')
  return (
    <div className="sc-view" data-script-view>
      <h4 className="sc-title">{sd.title}</h4>
      <section className={'sc-sec sc-facts' + (warn.length ? ' warn' : ' ok')} data-ssec="factcheck">
        <h5>{warn.length ? `⚠ Cek fakta otomatis: ${warn.length} hal perlu dicek` : '✓ Cek fakta otomatis'}</h5>
        <ul>
          {facts.map((f, i) => (
            <li key={i} className={f.level}>{f.text}</li>
          ))}
        </ul>
      </section>
      <PartView n={1} label="Hook pembuka" p={sd.hook} k="hook" />
      <section className="sc-sec" data-ssec="scenes">
        <h5>2 · Narasi utama · 3 · Transisi antaradegan</h5>
        {sd.scenes.map((s, i) => (
          <div key={i} className="sc-scene">
            <b>Adegan {i + 1} – {s.title}</b>
            <p className="sc-say">{s.narration}</p>
            {s.onScreen && <small className="sc-meta"><i>Teks layar:</i> {s.onScreen}</small>}
            {s.visual && <small className="sc-meta"><i>Visual:</i> {s.visual}</small>}
            {s.transition && (
              <div className="sc-trans" data-transition>
                <span>Transisi</span> {s.transition}
              </div>
            )}
          </div>
        ))}
      </section>
      <PartView n={4} label="Klimaks" p={sd.climax} k="climax" />
      <PartView n={5} label="Penutup" p={sd.closing} k="closing" />
      <PartView n={6} label="Call to action" p={sd.cta} k="cta" />
      <Duration e={e} />
      {sd.factsUsed.length > 0 && (
        <section className="sc-sec" data-ssec="facts-used">
          <h5>Fakta dari Research Department yang dipakai</h5>
          <ul className="sc-list">
            {sd.factsUsed.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}

function PartEditor({ label, p, onChange, visual = true }: { label: string; p: ScriptPart; onChange: (p: ScriptPart) => void; visual?: boolean }) {
  return (
    <fieldset className="sc-edit-part">
      <legend>{label}</legend>
      <label className="pm-field">
        <span>Narasi (diucapkan) · {countWords(p.narration)} kata</span>
        <textarea rows={3} value={p.narration} onChange={(e) => onChange({ ...p, narration: e.target.value })} />
      </label>
      {visual && (
        <div className="sc-edit-2">
          <label className="pm-field"><span>Teks layar</span><input value={p.onScreen ?? ''} onChange={(e) => onChange({ ...p, onScreen: e.target.value || undefined })} /></label>
          <label className="pm-field"><span>Visual</span><input value={p.visual ?? ''} onChange={(e) => onChange({ ...p, visual: e.target.value || undefined })} /></label>
        </div>
      )}
    </fieldset>
  )
}

function ScriptEditor({ initial, s, onCancel, onSave }: { initial: ScriptDoc; s: ScriptSettings; onCancel: () => void; onSave: (d: ScriptDoc, note: string) => Promise<void> }) {
  const [d, setD] = useState<ScriptDoc>(() => structuredClone(initial))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const e = estimateVO(d, s)
  const valid = d.hook.narration.trim() && d.scenes.some((x) => x.narration.trim()) && d.cta.narration.trim()
  const setScene = (i: number, patch: Partial<ScriptDoc['scenes'][number]>) => setD({ ...d, scenes: d.scenes.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  return (
    <div className="sc-editor" data-script-editor>
      <div className="sc-editor-est">
        Estimasi VO: <b>{mmss(e.seconds)}</b> · {e.words} kata · target {e.target!.min}–{e.target!.max} dtk ({e.fit})
      </div>
      <label className="pm-field">
        <span>Judul</span>
        <input value={d.title} onChange={(ev) => setD({ ...d, title: ev.target.value })} />
      </label>
      <PartEditor label="1 · Hook pembuka" p={d.hook} onChange={(hook) => setD({ ...d, hook })} />
      {d.scenes.map((sc, i) => (
        <fieldset key={i} className="sc-edit-part" data-edit-scene={i}>
          <legend>2 · Adegan {i + 1}</legend>
          <label className="pm-field"><span>Judul adegan</span><input value={sc.title} onChange={(ev) => setScene(i, { title: ev.target.value })} /></label>
          <label className="pm-field">
            <span>Narasi · {countWords(sc.narration)} kata</span>
            <textarea rows={4} value={sc.narration} onChange={(ev) => setScene(i, { narration: ev.target.value })} />
          </label>
          <div className="sc-edit-2">
            <label className="pm-field"><span>Teks layar</span><input value={sc.onScreen ?? ''} onChange={(ev) => setScene(i, { onScreen: ev.target.value || undefined })} /></label>
            <label className="pm-field"><span>Visual</span><input value={sc.visual ?? ''} onChange={(ev) => setScene(i, { visual: ev.target.value || undefined })} /></label>
          </div>
          <label className="pm-field"><span>3 · Transisi ke adegan berikutnya</span><input value={sc.transition ?? ''} onChange={(ev) => setScene(i, { transition: ev.target.value || undefined })} /></label>
          {d.scenes.length > 1 && (
            <button type="button" className="pm-btn sm ghost danger" onClick={() => setD({ ...d, scenes: d.scenes.filter((_, j) => j !== i) })}>
              <Icon name="trash" size={13} /> Hapus adegan
            </button>
          )}
        </fieldset>
      ))}
      {d.scenes.length < 40 && (
        <button type="button" className="pm-btn sm" onClick={() => setD({ ...d, scenes: [...d.scenes, { title: `Adegan ${d.scenes.length + 1}`, narration: '' }] })}>
          <Icon name="plus" size={13} /> Tambah adegan
        </button>
      )}
      <PartEditor label="4 · Klimaks" p={d.climax} onChange={(climax) => setD({ ...d, climax })} />
      <PartEditor label="5 · Penutup" p={d.closing} onChange={(closing) => setD({ ...d, closing })} visual={false} />
      <PartEditor label="6 · Call to action" p={d.cta} onChange={(cta) => setD({ ...d, cta })} />
      <label className="pm-field">
        <span>Catatan versi (opsional)</span>
        <input value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Apa yang diubah?" />
      </label>
      <div className="pm-row">
        <button className="pm-btn" onClick={onCancel}>Batal</button>
        <button
          className="pm-btn primary"
          disabled={!valid || busy}
          title={valid ? '' : 'Hook, minimal satu adegan, dan CTA wajib diisi'}
          onClick={async () => {
            setBusy(true)
            try {
              await onSave({ ...d, title: d.title.trim() || 'Tanpa judul', scenes: d.scenes.filter((x) => x.narration.trim()) }, note)
            } catch (err) {
              notify((err as Error).message, 'err')
            } finally {
              setBusy(false)
            }
          }}
        >
          Simpan sebagai versi baru
        </button>
      </div>
    </div>
  )
}

/** STEP 9 – studio Departemen Naskah (Scriptwriting) di dalam kartu tugas Naskah */
export function ScriptStudio({ project, task, doc, results, ai, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; results: Partial<Record<DeptId, ResultDoc>>; ai: AI; onOpenDept?: (d: DeptId) => void }) {
  const job = usePM((s) => s.running[project.id + ':naskah'])
  const resultsLoaded = usePM((s) => s.resultsLoaded)
  const s = settingsOf(project)
  const versions = doc?.versions ?? []
  const latest = versions[versions.length - 1]
  const [viewV, setViewV] = useState<number | null>(null)
  const [mode, setMode] = useState<'view' | 'revise' | 'edit' | 'text'>('view')
  const [note, setNote] = useState('')
  const [section, setSection] = useState<SectionKey | 'all'>('all')
  const [busy, setBusy] = useState(false)
  const [showSet, setShowSet] = useState(!versions.length)
  useEffect(() => setViewV(null), [latest?.v])
  const shown: ResultVersion | undefined = versions.find((v) => v.v === viewV) ?? latest
  const prevOfShown = shown ? versions[versions.findIndex((v) => v.v === shown.v) - 1] : undefined
  const locked = !!project.completedAt
  const canAI = aiUsable(ai) && !job && !locked
  const res = researchRef(project, results.riset)
  const shownSettings = shown?.scriptSettings ?? s
  const est = useMemo(() => (shown?.script ? estimateVO(shown.script, shownSettings) : null), [shown, shownSettings])
  const prevEst = prevOfShown?.script ? estimateVO(prevOfShown.script, prevOfShown.scriptSettings ?? s) : null
  const facts = useMemo(() => (shown?.script ? checkFacts(shown.script, res) : []), [shown, res])
  const budget = wordBudget(s)
  const next = DEPT_ORDER.filter((d) => DEPT_ORDER.indexOf(d) > DEPT_ORDER.indexOf('naskah') && project.tasks.some((t) => t.dept === d))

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
      notify('Naskah disalin')
    } catch {
      notify('Tidak bisa menyalin di browser ini', 'err')
    }
  }
  const sendRevision = () => {
    runDept(project.id, 'naskah', note.trim(), section)
    setNote('')
    setSection('all')
    setMode('view')
  }

  return (
    <div className="sc" data-script-studio>
      <div className={'sc-source ' + (res ? (res.approved ? 'ok' : 'warn') : 'err')} data-research-ref={res ? (res.approved ? 'approved' : 'draft') : 'none'}>
        <Icon name="search" size={14} />
        {res ? (
          <span>Sumber fakta: hasil Riset v{res.v} {res.approved ? '(disetujui)' : '(draf – setujui Riset dulu agar fakta terkunci)'}</span>
        ) : (
          <span>Belum ada hasil Riset. Naskah tidak akan memuat fakta spesifik – jalankan Riset (atau riset web) dulu.</span>
        )}
      </div>

      <button className="sc-set-toggle" onClick={() => setShowSet(!showSet)} aria-expanded={showSet}>
        <span>Pengaturan: <b>{style(s.style).label}</b> · <b>{durationLabel(s)}</b> · tempo <b>{pace(s.pace).label.toLowerCase()}</b></span>
        <Icon name={showSet ? 'collapse' : 'expand'} size={14} />
      </button>
      {showSet && <Settings project={project} s={s} disabled={locked || !!job} />}

      {job ? (
        <div className="pm-result live" data-script-live>
          <div className="pm-result-meta">
            <span className="pm-live-dot" /> {job.revision ? 'Claude merevisi naskah…' : 'Claude menulis naskah…'} {liveWords(job.text)}/{budget.min}–{budget.max} kata
            <button className="pm-btn sm" onClick={() => stopDept(project.id, 'naskah')}>
              <Icon name="stop" size={14} /> Hentikan
            </button>
          </div>
          <div className="sc-bar" aria-hidden>
            <i className="sc-bar-fill" style={{ width: Math.min(100, (liveWords(job.text) / budget.max) * 100) + '%', background: '#a43cff' }} />
          </div>
        </div>
      ) : shown ? (
        <div className="pm-result">
          {versions.length > 1 && (
            <div className="pm-versions" role="tablist" aria-label="Versi naskah">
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
              v{shown.v} · {shown.source === 'manual' ? 'Diedit manual' : shown.model ?? 'Claude'} · {new Date(shown.createdAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {shown.scriptSettings ? ` · ${style(shown.scriptSettings.style).label}, ${durationLabel(shown.scriptSettings)}` : ''}
              {est && prevEst ? ` · Δ v${prevOfShown!.v}: ${est.seconds - prevEst.seconds >= 0 ? '+' : ''}${est.seconds - prevEst.seconds} dtk` : ''}
              {shown.truncated ? ' · terpotong' : ''}
            </span>
            <span className="pm-row">
              <button className="pm-btn sm ghost" onClick={() => setMode(mode === 'text' ? 'view' : 'text')} aria-pressed={mode === 'text'}>
                {mode === 'text' ? 'Tampilan naskah' : 'Teks lengkap'}
              </button>
              <button className="pm-btn sm ghost" onClick={copy} aria-label="Salin naskah">
                <Icon name="copy" size={14} /> Salin
              </button>
            </span>
          </div>
          {shown.note && <div className="pm-note">Catatan revisi: {shown.note}</div>}
          {shown.scriptError && <div className="pm-error warn">{shown.scriptError}</div>}
          {shown.script && est && mode !== 'text' ? <ScriptView sd={shown.script} e={est} facts={facts} /> : <pre className="pm-text">{shown.text}</pre>}
        </div>
      ) : (
        <div className="pm-empty sm">{resultsLoaded ? 'Belum ada naskah. Atur gaya & durasi, lalu minta Claude menulis naskah.' : 'Memuat naskah…'}</div>
      )}

      {mode === 'revise' && !job && (
        <div className="pm-editor" data-script-revise>
          <div className="pm-field">
            <span>Bagian yang direvisi</span>
            <div className="pm-choices">
              {(Object.keys(SECTION_LABEL) as (SectionKey | 'all')[]).map((k) => (
                <button key={k} type="button" className={'pm-choice sm' + (section === k ? ' on' : '')} aria-pressed={section === k} onClick={() => setSection(k)} data-section={k}>
                  {SECTION_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="pm-choices sc-quick">
            {QUICK.map((q) => (
              <button key={q} type="button" className="pm-choice sm" onClick={() => setNote(note ? note + '; ' + q : q)}>+ {q}</button>
            ))}
          </div>
          <label className="pm-field">
            <span>Catatan revisi untuk Claude</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. Hook kurang kuat, klimaks kurang terasa, bahasa terlalu formal…" />
          </label>
          <small className="pm-muted">Fakta dari Riset tetap dikunci pada revisi. Versi lama tetap tersimpan.</small>
          <div className="pm-row">
            <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
            <button className="pm-btn primary" disabled={!note.trim() || !canAI} onClick={sendRevision}>
              <Icon name="revise" size={14} /> Kirim revisi ke Claude
            </button>
          </div>
        </div>
      )}

      {mode === 'edit' && !job && (
        <ScriptEditor
          initial={shown?.script ?? emptyScript()}
          s={s}
          onCancel={() => setMode('view')}
          onSave={async (d, n) => {
            await saveScript(project.id, d, n)
            setMode('view')
          }}
        />
      )}

      {(mode === 'view' || mode === 'text') && !job && !locked && (
        <div className="pm-actions">
          {!versions.length ? (
            <button className="pm-btn primary" disabled={!canAI} onClick={() => runDept(project.id, 'naskah')} title={aiUsable(ai) ? '' : ai.detail} data-write-script>
              <Icon name="play" size={14} /> Tulis naskah (Claude)
            </button>
          ) : (
            <>
              {task.status !== 'approved' && shown && (
                <button className="pm-btn ok" disabled={busy} onClick={() => act(() => approve(project.id, 'naskah', shown.v))}>
                  <Icon name="check" size={14} /> Setujui v{shown.v}
                </button>
              )}
              {task.status === 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => reopenTask(project.id, 'naskah'))}>
                  Buka lagi untuk revisi
                </button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI} onClick={() => setMode('revise')} title={aiUsable(ai) ? '' : ai.detail}>
                  <Icon name="revise" size={14} /> Revisi naskah
                </button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI} onClick={() => runDept(project.id, 'naskah')} title="Tulis ulang dari awal dengan pengaturan sekarang">
                  <Icon name="play" size={14} /> Buat ulang
                </button>
              )}
              {shown && shown.v !== latest?.v && task.status !== 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => restoreVersion(project.id, 'naskah', shown.v))}>
                  <Icon name="history" size={14} /> Pulihkan v{shown.v}
                </button>
              )}
            </>
          )}
          {task.status !== 'approved' && (
            <button className="pm-btn ghost" onClick={() => setMode('edit')} data-edit-script>
              <Icon name="edit" size={14} /> {versions.length ? 'Edit per bagian' : 'Tulis manual'}
            </button>
          )}
        </div>
      )}

      {next.length > 0 && (
        <section className="sc-next" data-script-next>
          <h5>{task.status === 'approved' ? `Naskah v${task.approvedV} diteruskan ke departemen berikutnya` : 'Setelah disetujui, naskah otomatis menjadi bahan departemen:'}</h5>
          <div className="sc-next-list">
            {next.map((d) => {
              const t = project.tasks.find((x) => x.dept === d)!
              return (
                <button key={d} className="sc-next-item" style={{ ['--c' as string]: deptById(d).color }} onClick={() => onOpenDept?.(d)} data-next={d} disabled={!onOpenDept}>
                  <Icon name={deptById(d).icon} size={15} />
                  <span>{deptById(d).name}</span>
                  <small>{task.status === 'approved' ? (t.versions ? TASK_META[t.status].label : 'Siap dijalankan') : TASK_META[t.status].label}</small>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

