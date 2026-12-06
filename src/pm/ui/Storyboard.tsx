import { useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { CAMS, FXS, placeLabel, PROPS, ROLES, TRANS } from '../production/kartun'
import { describeCast, genre } from '../production/director'
import type { VideoPlan } from '../production/types'
import { notify, redirectVideoPlan } from '../pmStore'

const lbl = (xs: { id: string; label: string }[], id?: string | null) => (id ? xs.find((x) => x.id === id)?.label ?? id : '')

/**
 * Storyboard Sutradara Cerita: seluruh arahan visual per adegan untuk DISETUJUI pengguna sebelum produksi.
 * Persetujuan = memulai render (tombol "Setujui & Render").
 */
export function StoryboardPanel({ projectId, plan, locked, err, pending, onApprove }: {
  projectId: string; plan: VideoPlan; locked: boolean; err: string | null; pending: boolean; onApprove: () => Promise<void>
}) {
  const d = plan.director
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState(true)
  const [showReport, setShowReport] = useState(false)
  const scenes = plan.scenes.filter((s) => s.include)
  const redirect = async () => {
    setBusy('Claude membaca ulang seluruh cerita…')
    try {
      await redirectVideoPlan(projectId, (t) => setBusy(`Claude menyutradarai… (${t.length} huruf)`))
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy('')
    }
  }
  if (!d)
    return (
      <div className="sb-panel sb-empty" data-sb-none>
        <b>🎬 Sutradara Cerita</b>
        <small className="pm-muted">Biarkan Claude membaca seluruh naskah, membagi adegan, dan menentukan latar, waktu, tokoh & gerakannya, kamera serta transisi tiap adegan – lalu storyboard ditampilkan untuk Anda setujui.</small>
        <button className="pm-btn sm primary" disabled={locked || !!busy} onClick={redirect} data-sb-direct>{busy || '🎬 Sutradarai dengan AI'}</button>
      </div>
    )
  const G = genre(d.genre)
  return (
    <div className="sb-panel" data-storyboard>
      <div className="sb-head">
        <b>🎬 Storyboard Sutradara · {scenes.length} adegan</b>
        <button className="pm-btn ghost sm" onClick={() => setOpen(!open)} data-sb-toggle>{open ? 'Ringkas' : 'Lihat semua adegan'}</button>
      </div>
      <div className="sb-meta">
        <span className="sb-chip" data-sb-genre>{G.label}</span>
        <span className="pm-muted">{d.look}</span>
      </div>
      <div className="sb-stats" data-sb-stats>
        <span><b>{d.stats.places}</b> latar berbeda</span>
        <span><b>{d.stats.cams}</b> jenis kamera</span>
        <span><b>{100 - d.stats.staticPct}%</b> adegan bergerak</span>
      </div>
      {d.characters.length > 0 && (
        <div className="sb-cast" data-sb-characters>
          <small className="pm-muted">Tokoh tetap (wajah & pakaian sama di semua adegan):</small>
          {d.characters.map((c) => <span key={c.name} className="sb-chip">{c.name} · {lbl(ROLES, c.who)}{c.desc ? ` – ${c.desc}` : ''}</span>)}
        </div>
      )}
      <button className="pm-btn ghost sm" onClick={() => setShowReport(!showReport)} data-sb-report-toggle>
        ✔ Pemeriksaan variasi & konsistensi ({d.report.length}) {showReport ? '▲' : '▼'}
      </button>
      {showReport && <ul className="sb-report" data-sb-report>{d.report.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      {open && (
        <ol className="sb-list" data-sb-list>
          {scenes.map((s, i) => {
            const k = s.k3d
            return (
              <li key={s.key} className="sb-scene" data-sb-scene={i + 1}>
                <div className="sb-n">{i + 1}</div>
                <div className="sb-body">
                  <b>{s.label}</b>
                  <p className="sb-nar">“{s.narration}”</p>
                  {s.visual && <p className="sb-vis" data-sb-visual>🎥 {s.visual}</p>}
                  {k && (
                    <div className="sb-tags">
                      <span title="Lokasi">📍 {placeLabel(k.place)}{s.continuity ? ' (lanjutan)' : ''}</span>
                      <span title="Waktu & suasana">{k.fx ? lbl(FXS, k.fx) : k.light === 'golden' ? 'Senja 🌇' : 'Siang ☀️'}</span>
                      <span title="Kamera">📷 {lbl(CAMS, k.cam)}</span>
                      <span title="Tokoh & aktivitas">🧍 {describeCast(k.cast)}</span>
                      {!!k.props?.length && <span title="Objek & lingkungan">✨ {k.props.map((p) => lbl(PROPS, p)).join(', ')}</span>}
                      {i > 0 && <span title="Transisi masuk">↪ {lbl(TRANS, k.trans ?? 'potong')}</span>}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div className="sb-voice" data-sb-voice>
        {plan.settings.voiceSource === 'rekaman' && plan.settings.ownVoice
          ? <span>🎙️ Suara: <b>voice over Anda</b> ({plan.settings.ownVoice.name}, {plan.settings.ownVoice.durationSec.toFixed(1)} dtk)</span>
          : <span>🔊 Suara: <b>Suara AI NEO</b>. Pakai TTS/rekaman sendiri? Upload <b>sebelum</b> menyetujui.</span>}
        <button className="pm-btn ghost sm" onClick={() => document.getElementById('vo-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} data-sb-goto-vo>📝 Naskah & upload suara ↓</button>
      </div>
      <div className="sb-actions">
        {d.approvedAt ? <span className="pm-muted" data-sb-approved>✅ Disetujui {new Date(d.approvedAt).toLocaleString('id-ID')}</span> : <span className="pm-muted">Belum disetujui – video belum dibuat.</span>}
        <button className="pm-btn sm" disabled={locked || !!busy || pending} onClick={redirect} data-sb-redirect>{busy || '🎬 Sutradarai ulang'}</button>
        <button className="pm-btn primary" disabled={!!busy || pending || !!err} onClick={async () => { setBusy('Mengirim ke antrean render…'); try { await onApprove() } finally { setBusy('') } }} data-sb-approve>
          <Icon name="film" size={14} /> {pending ? 'Render menunggu Claude…' : d.approvedAt ? 'Render lagi' : 'Setujui & Render'}
        </button>
      </div>
      <small className="pm-muted">Ingin mengubah sesuatu? Atur lokasi, kamera, tokoh & transisi per adegan di daftar adegan di bawah – perubahan langsung masuk storyboard.</small>
    </div>
  )
}
