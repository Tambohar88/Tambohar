import { useMemo, useState } from 'react'
import { ROBOTS } from '../../config/robots'
import { Icon } from '../../components/ui/icons'
import { CONTENT_TYPES, contentType, DEFAULT_DEPTS, DURATION_PRESETS, formatDuration, PLATFORMS } from '../catalog'
import { DEPARTMENTS } from '../departments'
import { createProject, goDashboard, openProject, updateProject, usePM, validateInput, type ProjectInput } from '../pmStore'
import type { ContentTypeId, DeptId, PlatformId } from '../types'

/** Formulir buat/ubah proyek: nama, jenis konten, platform, durasi, brief, pembagian departemen. */
export function ProjectForm({ editId }: { editId?: string }) {
  const existing = usePM((s) => (editId ? s.projects.find((p) => p.id === editId) ?? null : null))
  const init = useMemo<ProjectInput>(
    () =>
      existing
        ? { name: existing.name, contentType: existing.contentType, platforms: existing.platforms, durationSec: existing.durationSec, brief: existing.brief, depts: existing.tasks.map((t) => t.dept) }
        : { name: '', contentType: 'short-video', platforms: ['tiktok'], durationSec: 60, brief: '', depts: DEFAULT_DEPTS.video },
    [editId],
  )
  const [f, setF] = useState<ProjectInput>(init)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [customDur, setCustomDur] = useState(() => (init.durationSec && !DURATION_PRESETS.includes(init.durationSec) ? String(init.durationSec) : ''))
  const media = contentType(f.contentType).media
  const timed = media === 'video' || media === 'audio'
  const locked = new Set(existing?.tasks.filter((t) => t.versions > 0).map((t) => t.dept) ?? [])

  const setType = (id: ContentTypeId) => {
    const ct = contentType(id)
    setF((x) => ({ ...x, contentType: id, durationSec: ct.duration ?? x.durationSec, depts: existing ? x.depts : DEFAULT_DEPTS[ct.media] }))
    setCustomDur('')
  }
  const togglePlatform = (id: PlatformId) => setF((x) => ({ ...x, platforms: x.platforms.includes(id) ? x.platforms.filter((p) => p !== id) : [...x.platforms, id] }))
  const toggleDept = (id: DeptId) => !locked.has(id) && setF((x) => ({ ...x, depts: x.depts.includes(id) ? x.depts.filter((d) => d !== id) : [...x.depts, id] }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const err = validateInput(f)
    setError(err)
    if (err) return
    setBusy(true)
    try {
      if (existing) await updateProject(existing.id, f)
      else await createProject(f)
    } catch (x) {
      setError((x as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const cancel = () => (existing ? openProject(existing.id) : goDashboard())

  return (
    <form className="pm-form" onSubmit={submit} noValidate>
      <div className="pm-form-head">
        <button type="button" className="pm-icon-btn" onClick={cancel} aria-label="Kembali">
          <Icon name="back" size={18} />
        </button>
        <h3>{existing ? 'Ubah proyek' : 'Proyek baru'}</h3>
      </div>

      <label className="pm-field">
        <span>Nama proyek</span>
        <input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="mis. Tips Hemat Listrik di Rumah" autoFocus={!existing} name="name" />
      </label>

      <fieldset className="pm-field">
        <legend>Jenis konten</legend>
        <div className="pm-choices">
          {CONTENT_TYPES.map((c) => (
            <button type="button" key={c.id} className={'pm-choice' + (f.contentType === c.id ? ' on' : '')} aria-pressed={f.contentType === c.id} onClick={() => setType(c.id)} data-type={c.id}>
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="pm-field">
        <legend>Platform tujuan <small>(boleh lebih dari satu)</small></legend>
        <div className="pm-choices">
          {PLATFORMS.map((p) => (
            <button type="button" key={p.id} className={'pm-choice' + (f.platforms.includes(p.id) ? ' on' : '')} aria-pressed={f.platforms.includes(p.id)} onClick={() => togglePlatform(p.id)} data-platform={p.id}>
              {p.label}
              <small>{p.spec}</small>
            </button>
          ))}
        </div>
      </fieldset>

      {timed && (
        <fieldset className="pm-field">
          <legend>Durasi {media === 'video' ? 'video' : 'audio'}</legend>
          <div className="pm-choices">
            {DURATION_PRESETS.map((s) => (
              <button type="button" key={s} className={'pm-choice sm' + (f.durationSec === s && !customDur ? ' on' : '')} onClick={() => (setF({ ...f, durationSec: s }), setCustomDur(''))} data-dur={s}>
                {formatDuration(s)}
              </button>
            ))}
            <label className={'pm-choice sm pm-custom' + (customDur ? ' on' : '')}>
              <input
                inputMode="numeric"
                value={customDur}
                placeholder="lainnya"
                aria-label="Durasi kustom (detik)"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 5)
                  setCustomDur(v)
                  setF({ ...f, durationSec: v ? Number(v) : null })
                }}
              />
              dtk
            </label>
          </div>
        </fieldset>
      )}

      <label className="pm-field">
        <span>Brief / tujuan <small>(opsional, makin jelas makin baik)</small></span>
        <textarea value={f.brief} maxLength={4000} rows={4} onChange={(e) => setF({ ...f, brief: e.target.value })} placeholder="Topik, target audiens, pesan utama, gaya, CTA, referensi…" name="brief" />
      </label>

      <fieldset className="pm-field">
        <legend>Bagikan tugas ke departemen</legend>
        <div className="pm-dept-pick">
          {DEPARTMENTS.map((d) => {
            const on = f.depts.includes(d.id)
            return (
              <button type="button" key={d.id} className={'pm-dept-opt' + (on ? ' on' : '')} style={{ ['--c' as string]: d.color }} aria-pressed={on} onClick={() => toggleDept(d.id)} disabled={locked.has(d.id)} data-dept={d.id} title={locked.has(d.id) ? 'Sudah punya hasil – tidak bisa dihapus' : d.mission}>
                <span className="pm-check">{on && <Icon name="check" size={14} />}</span>
                <span>
                  <b>{d.name}</b>
                  <small>{ROBOTS.find((r) => r.id === d.robot)!.name} · {d.deliverable}</small>
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      {error && <div className="pm-error" role="alert">{error}</div>}
      <div className="pm-form-actions">
        <button type="button" className="pm-btn" onClick={cancel}>Batal</button>
        <button type="submit" className="pm-btn primary" disabled={busy}>
          {busy ? 'Menyimpan…' : existing ? 'Simpan perubahan' : 'Buat proyek'}
        </button>
      </div>
    </form>
  )
}
