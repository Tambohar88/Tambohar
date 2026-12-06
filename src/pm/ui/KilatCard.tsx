import { useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { durLabel, KILAT_DURATIONS, renderMinutes } from '../production/kilat'
import { createKartunKilat, notify, usePM } from '../pmStore'

/** Kartun 3D Otomatis: tulis JUDUL → Claude menulis cerita & menyutradarai semuanya → masuk antrean render */
export function KilatCard() {
  const ready = usePM((s) => s.repoState === 'ready')
  const [title, setTitle] = useState('')
  const [idea, setIdea] = useState('')
  const [more, setMore] = useState(false)
  const [sec, setSec] = useState<number>(60)
  const [own, setOwn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [words, setWords] = useState(0)
  const [err, setErr] = useState('')
  const go = async () => {
    setErr('')
    setBusy(true)
    setWords(0)
    try {
      await createKartunKilat(title, sec, idea, (t) => setWords(t.split(/\s+/).length), own)
      setTitle('')
      setIdea('')
    } catch (e) {
      setErr((e as Error).message)
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="kilat" data-kilat>
      <b className="kilat-h"><Icon name="film" size={16} /> Kartun 3D Otomatis – cukup tulis judul</b>
      <small className="pm-muted">Claude menulis ceritanya, lalu memilih sendiri tempat, tokoh, ekspresi & kamera setiap adegan. Hasil: video 9:16 (1080p) untuk Shorts, Reels & TikTok.</small>
      <div className="kilat-row">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul video, mis. Misteri Antartika" maxLength={80} disabled={busy} aria-label="Judul video" data-kilat-title onKeyDown={(e) => e.key === 'Enter' && title.trim() && !busy && ready && go()} />
        <button className="pm-btn primary" disabled={busy || !title.trim() || !ready} onClick={go} data-kilat-go>
          {busy ? 'Claude menulis…' : 'Buat Video'}
        </button>
      </div>
      <div className="kilat-row sm">
        <div className="pm-choices">
          {KILAT_DURATIONS.map((d) => (
            <button key={d} className={'pm-choice sm' + (sec === d ? ' on' : '')} disabled={busy} onClick={() => setSec(d)} data-kilat-sec={d}>{durLabel(d)}</button>
          ))}
        </div>
        <button className="pm-btn ghost sm" onClick={() => setMore(!more)} disabled={busy}>{more ? 'Tutup catatan' : '+ Catatan (opsional)'}</button>
      </div>
      <div className="kilat-row sm">
        <span className="pm-muted">Suara narasi:</span>
        <div className="pm-choices">
          <button className={'pm-choice sm' + (!own ? ' on' : '')} disabled={busy} onClick={() => setOwn(false)} data-kilat-voice="ai">Suara AI (Wanita Tegas)</button>
          <button className={'pm-choice sm' + (own ? ' on' : '')} disabled={busy} onClick={() => setOwn(true)} data-kilat-voice="rekaman">Rekaman saya 🎙️</button>
        </div>
      </div>
      {own && <small className="pm-muted" data-kilat-own-info>Setelah cerita jadi, NEO menampilkan naskahnya: rekam dengan Memo Suara iPhone, unggah, lalu tekan Render.</small>}
      <small className="pm-muted" data-kilat-info>Durasi {durLabel(sec)} · 3 detik pertama otomatis jadi HOOK (judul besar + kalimat pemancing) · perkiraan render oleh Claude ±{renderMinutes(sec)} menit{sec > 60 ? ' (YouTube Shorts, Reels & TikTok menerima sampai 3 menit)' : ''}.</small>
      {more && <textarea value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Opsional: arah cerita, mis. dibuat lucu, tokohnya anak sekolah…" maxLength={600} rows={2} disabled={busy} data-kilat-idea />}
      {busy && <div className="kilat-busy" data-kilat-busy>Claude sedang menulis cerita & menyutradarai adegan… {words ? `(${words} kata)` : ''}</div>}
      {err && <div className="pm-empty err" data-kilat-err>{err}</div>}
    </div>
  )
}
