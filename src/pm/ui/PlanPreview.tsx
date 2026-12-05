import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { cueAt, timeline } from '../production/build'
import { transition } from '../production/catalog'
import { blobUrl, deviceSpeak, hasDeviceSpeech, playMusicPreview } from '../production/media'
import type { AudioSettings, VideoFormat, VideoPlan, VideoScene } from '../production/types'
import { mmss } from '../script/estimate'

function Layer({ s, n, anim, dur }: { s: VideoScene; n: number; anim?: string; dur?: number }) {
  const style = anim ? { animationDuration: (dur ?? 0.5) + 's' } : undefined
  const cls = 'pv-layer' + (anim ? ' in-' + anim : '')
  if (s.media?.type === 'video')
    return (
      <div className={cls} style={style}>
        <video src={blobUrl(s.media.assetId)} muted autoPlay loop playsInline />
      </div>
    )
  if (s.media?.type === 'image')
    return (
      <div className={cls} style={style}>
        <img src={blobUrl(s.media.assetId)} alt="" className="pv-kb" />
      </div>
    )
  return (
    <div className={cls + ' pv-card c' + (n % 4)} style={style}>
      <small>{String(n).padStart(2, '0')} · {s.label}</small>
      <b>{s.onScreen || s.subtitle || s.narration.slice(0, 140)}</b>
    </div>
  )
}

/**
 * Pratinjau kasar di browser: urutan, durasi, transisi, subtitle, klip, musik & narasi (suara perangkat).
 * File akhir MP4 dirender Claude di cloud – pratinjau ini tidak menghasilkan file.
 */
export function PlanPreview({ plan, audio }: { plan: VideoPlan; audio: AudioSettings }) {
  const fmts = plan.settings.formats.length ? plan.settings.formats : (['9:16'] as VideoFormat[])
  const [fmt, setFmt] = useState<VideoFormat>(fmts[0])
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [voice, setVoice] = useState(true)
  const [withMusic, setWithMusic] = useState(true)
  const tl = useMemo(() => timeline(plan, audio), [plan, audio])
  const raf = useRef(0)
  const lastScene = useRef(-1)
  const stopVoice = useRef<() => void>(() => {})
  const stopMusic = useRef<() => void>(() => {})
  useEffect(() => {
    if (!fmts.includes(fmt)) setFmt(fmts[0])
  }, [fmts.join()]) // eslint-disable-line react-hooks/exhaustive-deps

  const idx = (() => {
    let k = 0
    tl.items.forEach((it, i) => {
      if (t >= it.start) k = i
    })
    return k
  })()

  const halt = () => {
    cancelAnimationFrame(raf.current)
    stopVoice.current()
    stopMusic.current()
    stopVoice.current = () => {}
    stopMusic.current = () => {}
    setPlaying(false)
  }
  useEffect(() => halt, []) // eslint-disable-line react-hooks/exhaustive-deps

  const play = () => {
    if (!tl.items.length) return
    const from = t >= tl.total - 0.05 ? 0 : t
    const t0 = performance.now() - from * 1000
    lastScene.current = -1
    setPlaying(true)
    if (withMusic && plan.settings.music !== 'none') stopMusic.current = playMusicPreview(plan.settings.music, plan.settings.musicVolume)
    const tick = () => {
      const now = (performance.now() - t0) / 1000
      if (now >= tl.total) {
        setT(tl.total)
        halt()
        return
      }
      setT(now)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  // narasi (suara perangkat) saat masuk adegan baru
  useEffect(() => {
    if (!playing || idx === lastScene.current) return
    lastScene.current = idx
    const it = tl.items[idx]
    if (voice && plan.settings.voice && it?.scene.narration.trim() && hasDeviceSpeech()) {
      stopVoice.current()
      stopVoice.current = deviceSpeak(it.scene.narration, { rate: audio.rate, pitch: audio.pitch, voice: audio.voice })
    }
  }, [idx, playing]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!tl.items.length) return null
  const cur = tl.items[idx]
  const local = t - cur.start
  const prev = idx > 0 && local < cur.tin ? tl.items[idx - 1] : null
  const tr = transition(cur.scene.transition)
  const subText = cur.scene.subtitle.trim() || cur.scene.narration
  const sub = plan.settings.subtitles ? cueAt(subText, cur.vo || Math.max(0.5, cur.dur - 0.4), local) : ''

  return (
    <div className="pv" data-plan-preview>
      <div className="pv-bar">
        {fmts.length > 1 &&
          fmts.map((f) => (
            <button key={f} className={'pm-choice sm' + (fmt === f ? ' on' : '')} onClick={() => setFmt(f)} data-pv-fmt={f}>
              {f}
            </button>
          ))}
        <label className="pv-opt">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Narasi (suara perangkat)
        </label>
        {plan.settings.music !== 'none' && (
          <label className="pv-opt">
            <input type="checkbox" checked={withMusic} onChange={(e) => setWithMusic(e.target.checked)} /> Musik
          </label>
        )}
      </div>
      <div className={'pv-frame ' + (fmt === '9:16' ? 'v' : 'h')} data-pv-frame={fmt}>
        {prev && <Layer key={'p' + prev.n} s={prev.scene} n={prev.n} />}
        <Layer key={'c' + cur.n} s={cur.scene} n={cur.n} anim={idx > 0 && tr.css !== 'cut' ? tr.css : undefined} dur={cur.tin} />
        {sub && <div className="pv-sub" data-pv-sub>{sub}</div>}
        <span className="pv-tag">Pratinjau · bukan file akhir</span>
      </div>
      <div className="pv-ctrl">
        <button className="pm-btn sm" onClick={() => (playing ? halt() : play())} data-pv-play aria-label={playing ? 'Jeda' : 'Putar'}>
          <Icon name={playing ? 'pause' : 'play'} size={14} />
        </button>
        <input type="range" min={0} max={tl.total} step={0.1} value={Math.min(t, tl.total)} onChange={(e) => (halt(), setT(Number(e.target.value)))} aria-label="Posisi" />
        <span className="pm-muted" data-pv-time>{mmss(t)} / {mmss(tl.total)}</span>
      </div>
      <small className="pm-muted">Adegan {cur.n}: {cur.scene.label}</small>
    </div>
  )
}
