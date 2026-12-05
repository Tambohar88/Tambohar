import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { TASK_META } from '../catalog'
import { referenceVersion } from '../ai/prompt'
import { mediaStatus } from '../ai/integrations'
import { deptById, DEPT_ORDER } from '../departments'
import { approve, notify, reopenTask, restoreVersion, runDept, saveStoryboard, setVisualSettings, stopDept, usePM } from '../pmStore'
import { settingsOf } from '../script/catalog'
import { mmss } from '../script/estimate'
import { ASPECTS, CAMERA_MOVES, CLIP_SECS, TRANSITIONS, visualSettingsOf, VSTYLES } from '../visual/catalog'
import { checkStoryboard } from '../visual/check'
import { characterSheetPrompt, fullClipPrompts, fullImagePrompt } from '../visual/compose'
import { exportAs, FORMATS, type ExportFormat } from '../visual/formats'
import type { VisualScope } from '../visual/prompt'
import { sceneSlots, secs } from '../visual/scenes'
import type { SceneSlot, Storyboard, VisualSettings } from '../visual/types'
import type { DeptId, Project, ResultDoc, ResultVersion, Task } from '../types'
import { aiUsable, ProviderPill, type useAIStatus } from './common'

type AI = ReturnType<typeof useAIStatus>

async function copyText(t: string, msg = 'Prompt disalin') {
  try {
    await navigator.clipboard.writeText(t)
    notify(msg)
  } catch {
    notify('Tidak bisa menyalin di browser ini', 'err')
  }
}

function CopyBtn({ text, label = 'Salin', msg }: { text: string; label?: string; msg?: string }) {
  return (
    <button className="pm-btn sm ghost" onClick={() => copyText(text, msg)}>
      <Icon name="copy" size={13} /> {label}
    </button>
  )
}

function Settings({ project, vs, disabled }: { project: Project; vs: VisualSettings; disabled: boolean }) {
  const save = (patch: Partial<VisualSettings>) => setVisualSettings(project.id, { ...vs, ...patch }).catch((e) => notify((e as Error).message, 'err'))
  return (
    <div className="sc-settings vs-settings" data-visual-settings>
      <div className="sc-set-row">
        <span>Gaya visual</span>
        <div className="pm-choices">
          {VSTYLES.map((x) => (
            <button key={x.id} type="button" className={'pm-choice sm' + (vs.style === x.id ? ' on' : '')} aria-pressed={vs.style === x.id} disabled={disabled} onClick={() => save({ style: x.id })} data-vstyle={x.id} title={x.look}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="sc-set-row">
        <span>Rasio</span>
        <div className="pm-choices">
          {ASPECTS.map((x) => (
            <button key={x.id} type="button" className={'pm-choice sm' + (vs.aspect === x.id ? ' on' : '')} aria-pressed={vs.aspect === x.id} disabled={disabled} onClick={() => save({ aspect: x.id })} data-aspect={x.id}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="sc-set-row">
        <span>Klip maks</span>
        <div className="pm-choices">
          {CLIP_SECS.map((x) => (
            <button key={x} type="button" className={'pm-choice sm' + (vs.clipSec === x ? ' on' : '')} aria-pressed={vs.clipSec === x} disabled={disabled} onClick={() => save({ clipSec: x })} data-clipsec={x}>
              {x} detik
            </button>
          ))}
        </div>
      </div>
      <small className="pm-muted">Panjang klip menentukan berapa klip yang dibutuhkan tiap adegan (banyak generator video membuat klip ± 5–10 detik, mis. Google Flow ± 8 detik).</small>
    </div>
  )
}

function SlotTable({ slots }: { slots: SceneSlot[] }) {
  return (
    <ol className="vs-slots" data-slots>
      {slots.map((s) => (
        <li key={s.n}>
          <b>{s.n}</b>
          <code>{mmss(s.start)}–{mmss(s.end)}</code>
          <span>{s.label}</span>
          <small>{secs(s.duration)}{s.clips > 1 ? ` · ${s.clips} klip` : ''}</small>
        </li>
      ))}
    </ol>
  )
}

function SceneCard({ n, slot, sc, sb, vs }: { n: number; slot: SceneSlot; sc: Storyboard['scenes'][number]; sb: Storyboard; vs: VisualSettings }) {
  const img = fullImagePrompt(sb, sc, vs)
  const clips = fullClipPrompts(sb, sc, slot, vs)
  const chars = sc.characters.map((id) => sb.characters.find((c) => c.id === id)?.name ?? id)
  const loc = sb.locations.find((l) => l.id === sc.location)?.name ?? sc.location
  return (
    <article className="vs-scene" data-scene={n}>
      <header>
        <b className="vs-num">Adegan {n}</b>
        <span className="vs-dur" data-duration>{mmss(slot.start)}–{mmss(slot.end)} · {secs(slot.duration)}</span>
        {clips.length > 1 && <span className="vs-chip">{clips.length} klip</span>}
      </header>
      <div className="vs-field" data-f="narration"><span>Narasi</span><p>{slot.narration}</p></div>
      <div className="vs-field" data-f="visual"><span>Deskripsi visual</span><p>{sc.visual || '—'}</p></div>
      {(chars.length > 0 || loc) && (
        <div className="vs-tags">
          {chars.map((c) => <span key={c} className="vs-chip c">{c}</span>)}
          {loc && <span className="vs-chip l">{loc}</span>}
        </div>
      )}
      <div className="vs-grid3">
        <div className="vs-field" data-f="camera"><span>Kamera</span><p>{sc.camera || '—'}</p></div>
        <div className="vs-field" data-f="lighting"><span>Pencahayaan</span><p>{sc.lighting || '—'}</p></div>
        <div className="vs-field" data-f="transition"><span>Transisi</span><p>{sc.transition || '—'}</p></div>
      </div>
      <div className="vs-prompt" data-f="image">
        <div><span>Prompt gambar</span><CopyBtn text={img} /></div>
        <p>{img}</p>
      </div>
      <div className="vs-prompt" data-f="animation">
        <div><span>Prompt animasi{clips.length > 1 ? ` (${clips.length} klip)` : ''}</span><CopyBtn text={clips.join('\n\n')} /></div>
        {clips.map((c, i) => (
          <p key={i}>{clips.length > 1 && <b>Klip {i + 1}: </b>}{c}</p>
        ))}
      </div>
    </article>
  )
}

function ExportPanel({ sb, slots, vs, project }: { sb: Storyboard; slots: SceneSlot[]; vs: VisualSettings; project: string }) {
  const [f, setF] = useState<ExportFormat>('flow')
  const text = useMemo(() => exportAs(f, { sb, slots, vs, project }), [f, sb, slots, vs, project])
  const meta = FORMATS.find((x) => x.id === f)!
  return (
    <section className="sc-sec vs-export" data-export>
      <h5>Format prompt untuk generator</h5>
      <div className="pm-choices">
        {FORMATS.map((x) => (
          <button key={x.id} type="button" className={'pm-choice sm' + (f === x.id ? ' on' : '')} aria-pressed={f === x.id} onClick={() => setF(x.id)} data-format={x.id}>
            {x.label}
          </button>
        ))}
      </div>
      <small className="pm-muted">{meta.desc}</small>
      <pre className="pm-text vs-export-text" data-export-text>{text}</pre>
      <button className="pm-btn primary" onClick={() => copyText(text, `Format ${meta.label} disalin`)} data-copy-export>
        <Icon name="copy" size={14} /> Salin semua ({meta.label})
      </button>
    </section>
  )
}

function StoryboardView({ sb, slots, vs, project }: { sb: Storyboard; slots: SceneSlot[]; vs: VisualSettings; project: string }) {
  const issues = useMemo(() => checkStoryboard(sb, slots), [sb, slots])
  const warn = issues.filter((x) => x.level === 'warn')
  return (
    <div className="sc-view" data-storyboard-view>
      <h4 className="sc-title">{sb.title}</h4>
      <section className={'sc-sec sc-facts' + (warn.length ? ' warn' : ' ok')} data-vcheck>
        <h5>{warn.length ? `⚠ Cek storyboard: ${warn.length} hal perlu dilengkapi` : '✓ Cek storyboard & konsistensi'}</h5>
        <ul>
          {issues.map((x, i) => <li key={i} className={x.level}>{x.text}</li>)}
        </ul>
      </section>
      {(sb.styleGuide.look || sb.styleGuide.palette) && (
        <section className="sc-sec" data-sec="style">
          <h5>Panduan visual</h5>
          <p className="vs-small">{[sb.styleGuide.look, sb.styleGuide.palette && 'Palet: ' + sb.styleGuide.palette, sb.styleGuide.lighting && 'Cahaya: ' + sb.styleGuide.lighting, sb.styleGuide.lens && 'Lensa: ' + sb.styleGuide.lens].filter(Boolean).join(' · ')}</p>
        </section>
      )}
      {sb.characters.length > 0 && (
        <section className="sc-sec" data-sec="characters">
          <h5>Karakter (dikunci untuk konsistensi)</h5>
          {sb.characters.map((c) => (
            <div key={c.id} className="vs-char" data-char={c.id}>
              <div>
                <b>{c.name}</b> <small>{c.id} · {c.role}</small>
                <p>{c.appearance}</p>
              </div>
              <CopyBtn text={characterSheetPrompt(sb, c, vs)} label="Prompt referensi" msg="Prompt referensi karakter disalin" />
            </div>
          ))}
        </section>
      )}
      {sb.locations.length > 0 && (
        <section className="sc-sec" data-sec="locations">
          <h5>Latar</h5>
          <ul className="sc-list">
            {sb.locations.map((l) => <li key={l.id}><b>{l.name}</b> ({l.id}) – {l.description}</li>)}
          </ul>
        </section>
      )}
      <div className="vs-scenes">
        {sb.scenes.map((sc, i) => slots[i] && <SceneCard key={i} n={slots[i].n} slot={slots[i]} sc={sc} sb={sb} vs={vs} />)}
      </div>
      <ExportPanel sb={sb} slots={slots} vs={vs} project={project} />
    </div>
  )
}

function StoryboardEditor({ initial, slots, onCancel, onSave }: { initial: Storyboard; slots: SceneSlot[]; onCancel: () => void; onSave: (sb: Storyboard, note: string) => Promise<void> }) {
  const [sb, setSb] = useState<Storyboard>(() => structuredClone(initial))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const setScene = (i: number, patch: Partial<Storyboard['scenes'][number]>) => setSb({ ...sb, scenes: sb.scenes.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const nextId = (pre: string, ids: string[]) => {
    let k = ids.length + 1
    while (ids.includes(pre + k)) k++
    return pre + k
  }
  return (
    <div className="sc-editor" data-storyboard-editor>
      <datalist id="vs-cams">{CAMERA_MOVES.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="vs-trans">{TRANSITIONS.map((c) => <option key={c} value={c} />)}</datalist>
      <label className="pm-field"><span>Judul</span><input value={sb.title} onChange={(e) => setSb({ ...sb, title: e.target.value })} /></label>
      <fieldset className="sc-edit-part">
        <legend>Karakter (deskripsi fisik dipakai identik di semua adegan)</legend>
        {sb.characters.map((c, i) => (
          <div key={i} className="vs-edit-char" data-edit-char={c.id}>
            <div className="sc-edit-2">
              <label className="pm-field"><span>Nama ({c.id})</span><input value={c.name} onChange={(e) => setSb({ ...sb, characters: sb.characters.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></label>
              <label className="pm-field"><span>Peran</span><input value={c.role} onChange={(e) => setSb({ ...sb, characters: sb.characters.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })} /></label>
            </div>
            <label className="pm-field"><span>Penampilan fisik (EN)</span><textarea rows={2} value={c.appearance} onChange={(e) => setSb({ ...sb, characters: sb.characters.map((x, j) => (j === i ? { ...x, appearance: e.target.value } : x)) })} /></label>
            <button type="button" className="pm-btn sm ghost danger" onClick={() => setSb({ ...sb, characters: sb.characters.filter((_, j) => j !== i), scenes: sb.scenes.map((s) => ({ ...s, characters: s.characters.filter((id) => id !== c.id) })) })}>
              <Icon name="trash" size={13} /> Hapus karakter
            </button>
          </div>
        ))}
        <button type="button" className="pm-btn sm" onClick={() => setSb({ ...sb, characters: [...sb.characters, { id: nextId('C', sb.characters.map((c) => c.id)), name: 'Karakter baru', role: '', appearance: '' }] })}>
          <Icon name="plus" size={13} /> Tambah karakter
        </button>
      </fieldset>
      <fieldset className="sc-edit-part">
        <legend>Latar</legend>
        {sb.locations.map((l, i) => (
          <div key={i} className="sc-edit-2">
            <label className="pm-field"><span>Nama ({l.id})</span><input value={l.name} onChange={(e) => setSb({ ...sb, locations: sb.locations.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></label>
            <label className="pm-field"><span>Deskripsi (EN)</span><input value={l.description} onChange={(e) => setSb({ ...sb, locations: sb.locations.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} /></label>
          </div>
        ))}
        <button type="button" className="pm-btn sm" onClick={() => setSb({ ...sb, locations: [...sb.locations, { id: nextId('L', sb.locations.map((l) => l.id)), name: 'Latar baru', description: '' }] })}>
          <Icon name="plus" size={13} /> Tambah latar
        </button>
      </fieldset>
      {sb.scenes.map((sc, i) => (
        <fieldset key={i} className="sc-edit-part" data-edit-scene={i}>
          <legend>Adegan {slots[i]?.n} · {secs(slots[i]?.duration ?? 0)}</legend>
          <small className="pm-muted">Narasi: {slots[i]?.narration}</small>
          <label className="pm-field"><span>Deskripsi visual</span><textarea rows={2} value={sc.visual} onChange={(e) => setScene(i, { visual: e.target.value })} /></label>
          <div className="pm-field">
            <span>Karakter di adegan ini</span>
            <div className="pm-choices">
              {sb.characters.map((c) => {
                const on = sc.characters.includes(c.id)
                return (
                  <button key={c.id} type="button" className={'pm-choice sm' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setScene(i, { characters: on ? sc.characters.filter((x) => x !== c.id) : [...sc.characters, c.id] })}>
                    {c.name}
                  </button>
                )
              })}
            </div>
          </div>
          <label className="pm-field">
            <span>Latar</span>
            <select value={sc.location} onChange={(e) => setScene(i, { location: e.target.value })}>
              <option value="">—</option>
              {sb.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <label className="pm-field"><span>Prompt gambar (EN)</span><textarea rows={3} value={sc.imagePrompt} onChange={(e) => setScene(i, { imagePrompt: e.target.value })} /></label>
          {sc.clips.map((c, k) => (
            <label key={k} className="pm-field"><span>Prompt animasi{sc.clips.length > 1 ? ` klip ${k + 1}` : ''} (EN)</span>
              <textarea rows={2} value={c} onChange={(e) => setScene(i, { clips: sc.clips.map((x, j) => (j === k ? e.target.value : x)), ...(k === 0 ? { animationPrompt: e.target.value } : {}) })} />
            </label>
          ))}
          <div className="sc-edit-2">
            <label className="pm-field"><span>Gerakan kamera</span><input list="vs-cams" value={sc.camera} onChange={(e) => setScene(i, { camera: e.target.value })} /></label>
            <label className="pm-field"><span>Transisi</span><input list="vs-trans" value={sc.transition} onChange={(e) => setScene(i, { transition: e.target.value })} /></label>
          </div>
          <label className="pm-field"><span>Pencahayaan</span><input value={sc.lighting} onChange={(e) => setScene(i, { lighting: e.target.value })} /></label>
        </fieldset>
      ))}
      <label className="pm-field"><span>Catatan versi (opsional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang diubah?" /></label>
      <div className="pm-row">
        <button className="pm-btn" onClick={onCancel}>Batal</button>
        <button
          className="pm-btn primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onSave({ ...sb, title: sb.title.trim() || 'Storyboard' }, note)
            } catch (e) {
              notify((e as Error).message, 'err')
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

/** STEP 10 – studio Departemen Produksi Visual di dalam kartu tugas Visual */
export function VisualStudio({ project, task, doc, results, ai, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; results: Partial<Record<DeptId, ResultDoc>>; ai: AI; onOpenDept?: (d: DeptId) => void }) {
  const job = usePM((s) => s.running[project.id + ':visual'])
  const resultsLoaded = usePM((s) => s.resultsLoaded)
  const vs = visualSettingsOf(project)
  const versions = doc?.versions ?? []
  const latest = versions[versions.length - 1]
  const [viewV, setViewV] = useState<number | null>(null)
  const [mode, setMode] = useState<'view' | 'revise' | 'edit' | 'text'>('view')
  const [note, setNote] = useState('')
  const [scope, setScope] = useState<VisualScope>('all')
  const [busy, setBusy] = useState(false)
  const [showSet, setShowSet] = useState(!versions.length)
  useEffect(() => setViewV(null), [latest?.v])
  const shown: ResultVersion | undefined = versions.find((v) => v.v === viewV) ?? latest
  const locked = !!project.completedAt
  const canAI = aiUsable(ai) && !job && !locked
  const naskah = referenceVersion(project, results.naskah)
  const naskahTask = project.tasks.find((t) => t.dept === 'naskah')
  const scriptOk = !!naskah?.script
  const plannedSlots = useMemo(() => (naskah?.script ? sceneSlots(naskah.script, naskah.scriptSettings ?? settingsOf(project), vs.clipSec) : []), [naskah, project, vs.clipSec])
  const next = DEPT_ORDER.filter((d) => DEPT_ORDER.indexOf(d) > DEPT_ORDER.indexOf('visual') && project.tasks.some((t) => t.dept === d))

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
  const sbOk = shown?.storyboard && shown.slots && shown.visualSettings
  const liveScenes = job ? (job.text.match(/"imagePrompt"\s*:/g) ?? []).length : 0

  return (
    <div className="sc vs" data-visual-studio>
      <div className={'sc-source ' + (scriptOk ? (naskahTask?.approvedV === naskah!.v ? 'ok' : 'warn') : 'err')} data-script-ref={scriptOk ? (naskahTask?.approvedV === naskah!.v ? 'approved' : 'draft') : 'none'}>
        <Icon name="workspace" size={14} />
        {scriptOk ? (
          <span>Sumber: naskah v{naskah!.v} {naskahTask?.approvedV === naskah!.v ? '(disetujui)' : '(draf – setujui naskah dulu)'} · {plannedSlots.length} adegan · {mmss(plannedSlots.length ? plannedSlots[plannedSlots.length - 1].end : 0)}</span>
        ) : (
          <span>Belum ada naskah terstruktur. Tulis & setujui naskah di Departemen Naskah dulu.</span>
        )}
      </div>
      {shown?.scriptV && naskah && shown.scriptV !== naskah.v && (
        <div className="pm-error warn" data-script-changed>Storyboard ini dibuat dari naskah v{shown.scriptV}, sedangkan naskah acuan sekarang v{naskah.v}. Buat ulang agar narasi & durasi sesuai.</div>
      )}

      <div className="vs-gen" data-generators>
        <div>
          <b>Generator gambar & video</b>
          <small>Belum ada layanan generasi yang terhubung. Aplikasi ini <u>tidak</u> membuat gambar atau video – departemen ini menyiapkan storyboard & prompt untuk Anda salin ke Google Flow atau platform lain.</small>
        </div>
        <ProviderPill status={mediaStatus('image-gen')} prefix="Gambar" />
        <ProviderPill status={mediaStatus('video-gen')} prefix="Video" />
      </div>

      <button className="sc-set-toggle" onClick={() => setShowSet(!showSet)} aria-expanded={showSet}>
        <span>Pengaturan: <b>{VSTYLES.find((x) => x.id === vs.style)?.label}</b> · <b>{vs.aspect}</b> · klip <b>{vs.clipSec} dtk</b></span>
        <Icon name={showSet ? 'collapse' : 'expand'} size={14} />
      </button>
      {showSet && <Settings project={project} vs={vs} disabled={locked || !!job} />}

      {job ? (
        <div className="pm-result live" data-visual-live>
          <div className="pm-result-meta">
            <span className="pm-live-dot" /> {job.revision ? 'Claude merevisi storyboard…' : 'Claude menyusun storyboard…'} {liveScenes}/{plannedSlots.length} adegan
            <button className="pm-btn sm" onClick={() => stopDept(project.id, 'visual')}>
              <Icon name="stop" size={14} /> Hentikan
            </button>
          </div>
          <div className="sc-bar" aria-hidden>
            <i className="sc-bar-fill" style={{ width: Math.min(100, (liveScenes / Math.max(1, plannedSlots.length)) * 100) + '%', background: '#1f8bff' }} />
          </div>
        </div>
      ) : shown ? (
        <div className="pm-result">
          {versions.length > 1 && (
            <div className="pm-versions" role="tablist" aria-label="Versi storyboard">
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
              {shown.slots ? ` · ${shown.slots.length} adegan · ${shown.slots.reduce((a, s) => a + s.clips, 0)} klip` : ''}
            </span>
            <span className="pm-row">
              <button className="pm-btn sm ghost" onClick={() => setMode(mode === 'text' ? 'view' : 'text')} aria-pressed={mode === 'text'}>
                {mode === 'text' ? 'Tampilan storyboard' : 'Teks lengkap'}
              </button>
              <CopyBtn text={shown.text} msg="Storyboard disalin" />
            </span>
          </div>
          {shown.note && <div className="pm-note">Catatan revisi: {shown.note}</div>}
          {shown.storyboardError && <div className="pm-error warn">{shown.storyboardError}</div>}
          {sbOk && mode !== 'text' ? <StoryboardView sb={shown.storyboard!} slots={shown.slots!} vs={shown.visualSettings!} project={project.name} /> : <pre className="pm-text">{shown.text}</pre>}
        </div>
      ) : (
        <div className="pm-empty sm vs-plan">
          {!resultsLoaded ? (
            'Memuat storyboard…'
          ) : plannedSlots.length ? (
            <>
              <b>Pembagian adegan dari naskah (durasi = voice-over):</b>
              <SlotTable slots={plannedSlots} />
              <span>Claude akan mengisi visual direction, karakter & latar, prompt gambar, prompt animasi, kamera, pencahayaan, dan transisi untuk tiap adegan.</span>
            </>
          ) : (
            'Belum ada storyboard.'
          )}
        </div>
      )}

      {mode === 'revise' && !job && (
        <div className="pm-editor" data-visual-revise>
          <div className="pm-field">
            <span>Bagian yang direvisi</span>
            <div className="pm-choices">
              <button type="button" className={'pm-choice sm' + (scope === 'all' ? ' on' : '')} onClick={() => setScope('all')} data-scope="all">Seluruh storyboard</button>
              <button type="button" className={'pm-choice sm' + (scope === 'characters' ? ' on' : '')} onClick={() => setScope('characters')} data-scope="characters">Karakter & latar</button>
              <select value={scope.startsWith('scene:') ? scope : ''} onChange={(e) => e.target.value && setScope(e.target.value as VisualScope)} aria-label="Pilih adegan">
                <option value="">Adegan tertentu…</option>
                {(shown?.slots ?? plannedSlots).map((s) => <option key={s.n} value={'scene:' + s.n}>Adegan {s.n}</option>)}
              </select>
            </div>
          </div>
          <label className="pm-field">
            <span>Catatan revisi untuk Claude</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. Buat suasana lebih gelap & misterius, kamera lebih dinamis, karakter pakai batik…" />
          </label>
          <div className="pm-row">
            <button className="pm-btn" onClick={() => setMode('view')}>Batal</button>
            <button className="pm-btn primary" disabled={!note.trim() || !canAI} onClick={() => (runDept(project.id, 'visual', note.trim(), scope), setNote(''), setScope('all'), setMode('view'))}>
              <Icon name="revise" size={14} /> Kirim revisi ke Claude
            </button>
          </div>
        </div>
      )}

      {mode === 'edit' && !job && sbOk && (
        <StoryboardEditor
          initial={shown!.storyboard!}
          slots={shown!.slots!}
          onCancel={() => setMode('view')}
          onSave={async (sb, n) => {
            await saveStoryboard(project.id, sb, { slots: shown!.slots!, vs: shown!.visualSettings!, scriptV: shown!.scriptV }, n)
            setMode('view')
          }}
        />
      )}

      {(mode === 'view' || mode === 'text') && !job && !locked && (
        <div className="pm-actions">
          {!versions.length ? (
            <button className="pm-btn primary" disabled={!canAI || !scriptOk} onClick={() => runDept(project.id, 'visual')} title={!scriptOk ? 'Butuh naskah terstruktur' : aiUsable(ai) ? '' : ai.detail} data-make-storyboard>
              <Icon name="play" size={14} /> Buat storyboard (Claude)
            </button>
          ) : (
            <>
              {task.status !== 'approved' && shown && (
                <button className="pm-btn ok" disabled={busy} onClick={() => act(() => approve(project.id, 'visual', shown.v))}>
                  <Icon name="check" size={14} /> Setujui v{shown.v}
                </button>
              )}
              {task.status === 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => reopenTask(project.id, 'visual'))}>Buka lagi untuk revisi</button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI || !scriptOk} onClick={() => setMode('revise')}>
                  <Icon name="revise" size={14} /> Revisi storyboard
                </button>
              )}
              {task.status !== 'approved' && (
                <button className="pm-btn" disabled={!canAI || !scriptOk} onClick={() => runDept(project.id, 'visual')} title="Buat ulang dari naskah acuan sekarang">
                  <Icon name="play" size={14} /> Buat ulang
                </button>
              )}
              {task.status !== 'approved' && sbOk && (
                <button className="pm-btn ghost" onClick={() => setMode('edit')} data-edit-storyboard>
                  <Icon name="edit" size={14} /> Edit adegan & prompt
                </button>
              )}
              {shown && shown.v !== latest?.v && task.status !== 'approved' && (
                <button className="pm-btn" disabled={busy} onClick={() => act(() => restoreVersion(project.id, 'visual', shown.v))}>
                  <Icon name="history" size={14} /> Pulihkan v{shown.v}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {next.length > 0 && (
        <section className="sc-next" data-visual-next>
          <h5>{task.status === 'approved' ? `Storyboard v${task.approvedV} diteruskan ke departemen berikutnya` : 'Setelah disetujui, storyboard menjadi bahan departemen:'}</h5>
          <div className="sc-next-list">
            {next.map((d) => {
              const t = project.tasks.find((x) => x.dept === d)!
              return (
                <button key={d} className="sc-next-item" style={{ ['--c' as string]: deptById(d).color }} onClick={() => onOpenDept?.(d)} data-next={d} disabled={!onOpenDept}>
                  <Icon name={deptById(d).icon} size={15} />
                  <span>{deptById(d).name}</span>
                  <small>{TASK_META[t.status].label}</small>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

