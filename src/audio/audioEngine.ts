import { setNotifyHook, studio } from '../state/store'

/**
 * STEP 6: audio prosedural (Web Audio API, tanpa file):
 * - ambient: dengung sintetis lembut + "blip" data acak sesekali
 * - efek UI: klik tombol & notifikasi
 * Konteks audio dibuat/di-resume di dalam handler sentuhan (syarat Safari iOS).
 */
let ctx: AudioContext | null = null
let master: GainNode | null = null
let ambient: GainNode | null = null
let blipTimer: number | undefined

function ensure() {
  if (ctx) return ctx
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // ambient pad: 3 osilator → lowpass yang "bernapas" pelan
  ambient = ctx.createGain()
  ambient.gain.value = 0.22
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 520
  lp.Q.value = 0.7
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.frequency.value = 0.06
  lfoGain.gain.value = 260
  lfo.connect(lfoGain).connect(lp.frequency)
  lfo.start()
  ;[
    [55, 'sine', 0.5],
    [82.41, 'triangle', 0.18],
    [110.3, 'sine', 0.22],
    [164.8, 'sine', 0.06],
  ].forEach(([f, type, g]) => {
    const o = ctx!.createOscillator()
    const gn = ctx!.createGain()
    o.type = type as OscillatorType
    o.frequency.value = f as number
    o.detune.value = (Math.random() - 0.5) * 8
    gn.gain.value = g as number
    o.connect(gn).connect(lp)
    o.start()
  })
  lp.connect(ambient).connect(master)
  return ctx
}

function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', slide = 0, delay = 0) {
  if (!ctx || !master) return
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function scheduleBlips() {
  window.clearTimeout(blipTimer)
  blipTimer = window.setTimeout(() => {
    if (studio.get().audioOn) {
      const base = [880, 1174.7, 1318.5, 1760][Math.floor(Math.random() * 4)]
      tone(base, 0.09, 0.035, 'sine')
      if (Math.random() < 0.5) tone(base * 1.5, 0.08, 0.025, 'sine', 0, 0.11)
    }
    scheduleBlips()
  }, 2500 + Math.random() * 4500)
}

export const sfx = {
  click: () => studio.get().audioOn && tone(1400, 0.05, 0.05, 'triangle', 0.7),
  ping: () => {
    if (!studio.get().audioOn) return
    tone(988, 0.12, 0.06, 'sine')
    tone(1480, 0.16, 0.05, 'sine', 0, 0.07)
  },
}

/** Panggil dari handler klik/sentuh. */
export function setAudio(on: boolean) {
  studio.set({ audioOn: on })
  const c = ensure()
  if (!c || !master) return
  if (on) {
    void c.resume()
    master.gain.cancelScheduledValues(c.currentTime)
    master.gain.setTargetAtTime(studio.get().volume * 0.5, c.currentTime, 0.25)
    scheduleBlips()
    tone(660, 0.12, 0.05, 'sine')
    tone(990, 0.18, 0.05, 'sine', 0, 0.09)
  } else {
    master.gain.cancelScheduledValues(c.currentTime)
    master.gain.setTargetAtTime(0, c.currentTime, 0.15)
    window.clearTimeout(blipTimer)
    window.setTimeout(() => !studio.get().audioOn && c.suspend(), 900)
  }
}

export function setVolume(v: number) {
  studio.set({ volume: v })
  if (ctx && master && studio.get().audioOn) master.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.1)
}

/** Pasang bunyi klik untuk semua tombol HUD + bunyi notifikasi. */
export function installUiSounds() {
  setNotifyHook(() => sfx.ping())
  document.addEventListener(
    'click',
    (e) => {
      if ((e.target as HTMLElement | null)?.closest?.('button')) sfx.click()
    },
    true,
  )
}
