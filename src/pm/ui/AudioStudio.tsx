import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { audioSettingsOf, clampRate, ENGINE, INTONATIONS, PITCHES, RATE_MAX, RATE_MIN, VOICES } from '../production/catalog'
import { scriptRef, voSegmentsOf, voSeconds } from '../production/build'
import { claudeTTS, deviceSpeak, deviceVoices, hasDeviceSpeech, type TtsNS } from '../production/media'
import type { AudioSettings } from '../production/types'
import { mmss } from '../script/estimate'
import { createProduction, notify, setAudioSettings, usePM } from '../pmStore'
import type { DeptId, Project, ResultDoc, Task } from '../types'
import { JobPanel, RenderHow } from './ProdShared'

/** pilihan suara/tempo/nada/intonasi – dipakai Audio Studio & Video Studio */
export function VoiceControls({ value, onChange, disabled }: { value: AudioSettings; onChange: (a: AudioSettings) => void; disabled?: boolean }) {
  return (
    <div className="pd-voice" data-voice-controls>
      <div className="pm-field">
        <span>Suara</span>
        <div className="pm-choices">
          {VOICES.map((v) => (
            <button key={v.id} className={'pm-choice sm' + (value.voice === v.id ? ' on' : '')} disabled={disabled} onClick={() => onChange({ ...value, voice: v.id })} title={v.desc} data-voice={v.id}>
              {v.label}
            </button>
          ))}
        </div>
        <small className="pm-muted">{VOICES.find((v) => v.id === value.voice)?.desc}</small>
      </div>
      <label className="pm-field">
        <span>Kecepatan bicara · ×{value.rate.toFixed(2).replace('.', ',')}</span>
        <input type="range" min={RATE_MIN} max={RATE_MAX} step={0.05} value={value.rate} disabled={disabled} onChange={(e) => onChange({ ...value, rate: clampRate(Number(e.target.value)) })} data-rate />
      </label>
      <div className="pm-field">
        <span>Nada</span>
        <div className="pm-choices">
          {PITCHES.map((p) => (
            <button key={p.id} className={'pm-choice sm' + (value.pitch === p.id ? ' on' : '')} disabled={disabled} onClick={() => onChange({ ...value, pitch: p.id })} data-pitch={p.id}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="pm-field">
        <span>Intonasi</span>
        <div className="pm-choices">
          {INTONATIONS.map((p) => (
            <button key={p.id} className={'pm-choice sm' + (value.intonation === p.id ? ' on' : '')} disabled={disabled} onClick={() => onChange({ ...value, intonation: p.id })} title={p.desc} data-intonation={p.id}>
              {p.label}
            </button>
          ))}
        </div>
        <small className="pm-muted">{INTONATIONS.find((p) => p.id === value.intonation)?.desc} (diatur lewat rentang nada mesin TTS)</small>
      </div>
    </div>
  )
}

/** simpan pengaturan suara proyek (ditunda agar slider tidak membanjiri database) */
export function useAudioSettings(project: Project): [AudioSettings, (a: AudioSettings) => void] {
  const saved = audioSettingsOf(project)
  const [a, setA] = useState(saved)
  const timer = useRef(0)
  const key = JSON.stringify(saved)
  useEffect(() => setA(JSON.parse(key)), [key])
  const update = (n: AudioSettings) => {
    setA(n)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAudioSettings(project.id, n).catch(() => {}), 700)
  }
  return [a, update]
}

/** pratinjau suara: suara perangkat (Web Speech) dan, bila tersedia, suara Claude */
export function usePreview() {
  const [playing, setPlaying] = useState<string | null>(null)
  const [tts, setTts] = useState<TtsNS | null>(null)
  const [voicesN, setVoicesN] = useState(0)
  const stopRef = useRef<() => void>(() => {})
  useEffect(() => {
    claudeTTS().then(setTts)
    if (!hasDeviceSpeech()) return
    const f = () => setVoicesN(deviceVoices().length)
    f()
    speechSynthesis.addEventListener?.('voiceschanged', f)
    return () => {
      speechSynthesis.removeEventListener?.('voiceschanged', f)
      stopRef.current()
    }
  }, [])
  const stop = () => {
    stopRef.current()
    stopRef.current = () => {}
    setPlaying(null)
  }
  const device = (id: string, text: string, a: AudioSettings) => {
    stop()
    setPlaying(id)
    stopRef.current = deviceSpeak(text, { rate: a.rate, pitch: a.pitch, voice: a.voice }, () => setPlaying((p) => (p === id ? null : p)))
  }
  const claude = async (id: string, text: string, a: AudioSettings) => {
    if (!tts) return
    stop()
    setPlaying(id)
    stopRef.current = () => void tts.stop().catch(() => {})
    try {
      await tts.speak(text.slice(0, 2000), { rate: a.rate, language: 'id' })
    } catch (e) {
      const c = (e as { code?: string })?.code
      if (c && c !== 'stopped') notify(c === 'not_granted' ? 'Suara Claude dimatikan untuk artifact ini.' : 'Suara Claude tidak tersedia saat ini.', 'err')
    } finally {
      setPlaying((p) => (p === id ? null : p))
    }
  }
  return { playing, stop, device, claude, hasClaude: !!tts, deviceOk: hasDeviceSpeech(), deviceIndo: voicesN > 0 }
}

export function PreviewNote({ pv }: { pv: ReturnType<typeof usePreview> }) {
  return (
    <small className="pm-muted pd-prev-note" data-preview-note>
      Pratinjau memakai {pv.deviceOk ? (pv.deviceIndo ? 'suara bahasa Indonesia bawaan perangkat' : 'suara bawaan perangkat (perangkat ini tidak punya suara bahasa Indonesia)') : 'suara perangkat (tidak tersedia di browser ini)'}
      {pv.hasClaude ? ' atau suara Claude' : ''} – hanya untuk didengar, bukan file akhir. File MP3/WAV dibuat mesin {ENGINE.tts}.
    </small>
  )
}

/** STEP 11 – Studio Audio: TTS bahasa Indonesia dari naskah → file MP3/WAV nyata */
export function AudioStudio({ project, results, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; results: Partial<Record<DeptId, ResultDoc>>; onOpenDept?: (d: DeptId) => void }) {
  const [a, setA] = useAudioSettings(project)
  const pv = usePreview()
  const segs = useMemo(() => voSegmentsOf(project, results), [project, results])
  const ref = scriptRef(project, results)
  const all = usePM((s) => s.production)
  const jobs = useMemo(() => all.filter((j) => j.projectId === project.id && j.kind === 'audio'), [all, project.id])
  const [busy, setBusy] = useState(false)
  const total = segs.reduce((t, s) => t + voSeconds(s.text, a.rate), 0) + Math.max(0, segs.length - 1) * 0.4
  const locked = !!project.completedAt
  const pending = jobs.find((j) => j.status === 'queued' || j.status === 'running')

  const render = async () => {
    setBusy(true)
    try {
      await createProduction('audio', project.id, { title: project.name, audio: a, segments: segs, scriptV: ref?.v ?? null })
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="pd-studio" data-audio-studio>
      <header className="pd-head">
        <b><Icon name="mic" size={16} /> Studio Audio · Text-to-Speech bahasa Indonesia</b>
        <small>{ENGINE.tts} · {ENGINE.where}</small>
      </header>

      {!segs.length ? (
        <div className="pm-empty sm" data-no-script>
          Belum ada naskah terstruktur. Tulis naskah di departemen Naskah dulu – voice over memakai narasi naskah apa adanya.
          {onOpenDept && (
            <button className="pm-btn sm" onClick={() => onOpenDept('naskah')}>Buka Naskah</button>
          )}
        </div>
      ) : (
        <>
          <div className="pm-muted" data-vo-source>
            Sumber: naskah v{ref?.v}{project.tasks.find((t) => t.dept === 'naskah')?.approvedV === ref?.v ? ' (disetujui)' : ' (terbaru, belum disetujui)'} · {segs.length} bagian · perkiraan ± {mmss(total)}
          </div>
          <VoiceControls value={a} onChange={setA} disabled={locked} />

          <div className="pd-segs">
            {segs.map((s) => (
              <div className="pd-seg" key={s.key} data-seg={s.key}>
                <div className="pd-seg-head">
                  <b>{s.label}</b>
                  <span className="pm-muted">± {voSeconds(s.text, a.rate).toFixed(1).replace('.', ',')} dtk</span>
                  {pv.deviceOk && (
                    <button className="pm-btn sm ghost" onClick={() => (pv.playing === s.key ? pv.stop() : pv.device(s.key, s.text, a))} aria-label={'Pratinjau ' + s.label} data-preview-seg>
                      <Icon name={pv.playing === s.key ? 'stop' : 'play'} size={13} />
                    </button>
                  )}
                </div>
                <p>{s.text}</p>
              </div>
            ))}
          </div>

          <div className="pd-preview">
            <div className="pm-row">
              {pv.deviceOk && (
                <button className="pm-btn" onClick={() => (pv.playing === 'all' ? pv.stop() : pv.device('all', segs.map((s) => s.text).join(' … '), a))} data-preview-all>
                  <Icon name={pv.playing === 'all' ? 'stop' : 'soundOn'} size={14} /> {pv.playing === 'all' ? 'Hentikan' : 'Pratinjau suara (perangkat)'}
                </button>
              )}
              {pv.hasClaude && (
                <button className="pm-btn" onClick={() => (pv.playing === 'claude' ? pv.stop() : pv.claude('claude', segs.map((s) => s.text).join('\n\n'), a))} data-preview-claude>
                  <Icon name={pv.playing === 'claude' ? 'stop' : 'soundOn'} size={14} /> {pv.playing === 'claude' ? 'Hentikan' : 'Dengarkan (suara Claude)'}
                </button>
              )}
            </div>
            <PreviewNote pv={pv} />
          </div>

          {!locked && (
            <div className="pm-actions">
              <button className="pm-btn primary" disabled={busy || !!pending} onClick={render} data-render-audio title={pending ? 'Masih ada render yang menunggu' : ''}>
                <Icon name="mic" size={14} /> {pending ? 'Render menunggu Claude…' : 'Render voice over (MP3 + WAV)'}
              </button>
            </div>
          )}
          {!jobs.length && <RenderHow />}
        </>
      )}

      {jobs.slice(0, 3).map((j) => (
        <JobPanel key={j.id} job={j} />
      ))}
    </section>
  )
}
