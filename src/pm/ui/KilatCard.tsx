import { useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { durLabel, KILAT_DURATIONS, renderMinutes } from '../production/kilat'
import { createKartunKilat, createStoryFromScript, notify, usePM } from '../pmStore'

/**
 * Kartun 3D Otomatis: tulis JUDUL (Claude menulis cerita) ATAU tempel NASKAH STORYTELLING sendiri →
 * Sutradara Cerita menyusun storyboard (latar, tokoh, gerakan, kamera, transisi) → pengguna menyetujui → render.
 */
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
  const [mode, setMode] = useState<'judul' | 'naskah'>('judul')
  const [story, setStory] = useState('')
  const go = async () => {
    setErr('')
    setBusy(true)
    setWords(0)
    try {
      if (mode === 'naskah') await createStoryFromScript(title, story, idea, (t) => setWords(t.split(/\s+/).length), own)
      else await createKartunKilat(title, sec, idea, (t) => setWords(t.split(/\s+/).length), own)
      setTitle('')
      setIdea('')
      setStory('')
    } catch (e) {
      setErr((e as Error).message)
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="kilat" data-kilat>
      <b className="kilat-h"><Icon name="film" size={16} /> Kartun 3D Otomatis + Sutradara Cerita</b>
      <div className="pm-choices" data-kilat-modes>
        <button className={'pm-choice sm' + (mode === 'judul' ? ' on' : '')} disabled={busy} onClick={() => setMode('judul')} data-kilat-mode="judul">Dari judul</button>
        <button className={'pm-choice sm' + (mode === 'naskah' ? ' on' : '')} disabled={busy} onClick={() => setMode('naskah')} data-kilat-mode="naskah">Dari naskah Storytelling saya</button>
      </div>
      <small className="pm-muted">{mode === 'judul'
        ? 'Claude menulis ceritanya, lalu menyutradarai tiap adegan: latar sesuai cerita, tokoh yang bergerak, kamera & transisi. Storyboard ditampilkan dulu untuk Anda setujui.'
        : 'Tempel naskah Anda. Claude membaca seluruh cerita, membagi adegan (narasi Anda tidak diubah), lalu menentukan latar, waktu, tokoh & gerakan, kamera dan transisi. Storyboard ditampilkan dulu untuk Anda setujui.'}</small>
      {mode === 'naskah' && (
        <textarea value={story} onChange={(e) => setStory(e.target.value)} placeholder="Tempel naskah Storytelling di sini…" maxLength={20000} rows={7} disabled={busy} aria-label="Naskah Storytelling" data-story-text />
      )}
      <div className="kilat-row">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={mode === 'judul' ? 'Judul video, mis. Misteri Antartika' : 'Judul (opsional)'} maxLength={80} disabled={busy} aria-label="Judul video" data-kilat-title onKeyDown={(e) => e.key === 'Enter' && mode === 'judul' && title.trim() && !busy && ready && go()} />
        <button className="pm-btn primary" disabled={busy || !ready || (mode === 'judul' ? !title.trim() : story.trim().split(/\s+/).length < 8)} onClick={go} data-kilat-go>
          {busy ? (mode === 'judul' ? 'Claude menulis…' : 'Claude menyutradarai…') : mode === 'judul' ? 'Buat Storyboard' : 'Analisis & Susun Storyboard'}
        </button>
      </div>
      {mode === 'judul' && <div className="kilat-row sm">
        <div className="pm-choices">
          {KILAT_DURATIONS.map((d) => (
            <button key={d} className={'pm-choice sm' + (sec === d ? ' on' : '')} disabled={busy} onClick={() => setSec(d)} data-kilat-sec={d}>{durLabel(d)}</button>
          ))}
        </div>
        <button className="pm-btn ghost sm" onClick={() => setMore(!more)} disabled={busy}>{more ? 'Tutup catatan' : '+ Catatan (opsional)'}</button>
      </div>}
      {mode === 'naskah' && <button className="pm-btn ghost sm" onClick={() => setMore(!more)} disabled={busy}>{more ? 'Tutup catatan' : '+ Catatan untuk sutradara (opsional)'}</button>}
      <div className="kilat-row sm">
        <span className="pm-muted">Suara narasi:</span>
        <div className="pm-choices">
          <button className={'pm-choice sm' + (!own ? ' on' : '')} disabled={busy} onClick={() => setOwn(false)} data-kilat-voice="ai">Suara AI (Wanita Tegas)</button>
          <button className={'pm-choice sm' + (own ? ' on' : '')} disabled={busy} onClick={() => setOwn(true)} data-kilat-voice="rekaman">Rekaman saya 🎙️</button>
        </div>
      </div>
      {own && <small className="pm-muted" data-kilat-own-info>Setelah storyboard jadi, NEO menampilkan naskahnya: rekam dengan Memo Suara iPhone, unggah, lalu tekan "Setujui & Render".</small>}
      {mode === 'judul' && <small className="pm-muted" data-kilat-info>Durasi {durLabel(sec)} · 3 detik pertama otomatis jadi HOOK (judul besar + kalimat pemancing) · perkiraan render oleh Claude ±{renderMinutes(sec)} menit{sec > 60 ? ' (YouTube Shorts, Reels & TikTok menerima sampai 3 menit)' : ''}.</small>}
      {more && <textarea value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Opsional: arah cerita, mis. dibuat lucu, tokohnya anak sekolah…" maxLength={600} rows={2} disabled={busy} data-kilat-idea />}
      {busy && <div className="kilat-busy" data-kilat-busy>{mode === 'judul' ? 'Claude sedang menulis cerita & menyutradarai adegan…' : 'Claude membaca seluruh cerita & menyusun storyboard…'} {words ? `(${words} kata)` : ''}</div>}
      {err && <div className="pm-empty err" data-kilat-err>{err}</div>}
    </div>
  )
}
