import { useEffect } from 'react'
import { cameraCommands, IS_MOBILE, notify, studio, useStudio, type QualityMode } from '../../state/store'
import { setAudio, setVolume } from '../../audio/audioEngine'
import { Icon } from './icons'

const QUALITY: { k: QualityMode; label: string; hint: string }[] = [
  { k: 'auto', label: 'Auto', hint: 'Menyesuaikan FPS' },
  { k: 'low', label: 'Hemat', hint: 'Baterai & HP lama' },
  { k: 'medium', label: 'Seimbang', hint: 'Default HP' },
  { k: 'high', label: 'Tinggi', hint: 'Desktop' },
]
const GFX_LABEL = { low: 'Hemat', medium: 'Seimbang', high: 'Tinggi' } as const

function Toggle({ label, desc, on, onChange }: { label: string; desc?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-row">
      <span>
        <b>{label}</b>
        {desc && <small>{desc}</small>}
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  )
}

/** STEP 6: panel pengaturan – grafis adaptif, tampilan, audio, pintu, sistem, bantuan gestur. */
export function SettingsPanel() {
  const s = useStudio((st) => st)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && studio.set({ settingsOpen: false })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  if (!s.settingsOpen) return null
  const close = () => studio.set({ settingsOpen: false })
  return (
    <div className="settings-backdrop" onClick={close}>
      <section className="settings" role="dialog" aria-modal="true" aria-label="Pengaturan" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>
            <Icon name="gear" /> Pengaturan
          </h2>
          <button className="icon-btn" onClick={close} aria-label="Tutup pengaturan">
            <Icon name="close" />
          </button>
        </header>
        <div className="settings-body">
          <div className="section-title">
            Grafis <span className="fps">{s.fps} FPS · {GFX_LABEL[s.gfx]}</span>
          </div>
          <div className="segmented" role="radiogroup" aria-label="Kualitas grafis">
            {QUALITY.map((q) => (
              <button key={q.k} role="radio" aria-checked={s.quality === q.k} className={s.quality === q.k ? 'active' : ''} onClick={() => studio.set({ quality: q.k })}>
                <b>{q.label}</b>
                <small>{q.hint}</small>
              </button>
            ))}
          </div>
          <p className="settings-note">
            {IS_MOBILE ? 'Perangkat mobile terdeteksi: ' : ''}mode Auto menurunkan resolusi, bayangan, bloom, pantulan & partikel saat FPS turun, lalu menaikkannya lagi saat lancar.
          </p>
          <Toggle label="Pantulan lantai" desc={s.gfx === 'low' ? 'Nonaktif di mode Hemat' : undefined} on={s.reflections} onChange={(v) => studio.set({ reflections: v })} />
          <Toggle label="Partikel digital" on={s.particles} onChange={(v) => studio.set({ particles: v })} />

          <div className="section-title">Tampilan</div>
          <Toggle label="Label zona" on={s.labels} onChange={(v) => studio.set({ labels: v })} />
          <Toggle label="Atap" desc="Tutup ruangan dari atas" on={s.ceiling} onChange={(v) => studio.set({ ceiling: v })} />
          <Toggle label="Kamera berputar otomatis" desc="Mode presentasi" on={s.autoRotate} onChange={(v) => studio.set({ autoRotate: v })} />

          <div className="section-title">Audio</div>
          <Toggle label="Audio ambient & efek" on={s.audioOn} onChange={(v) => setAudio(v)} />
          <label className="range-row">
            <span>Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" />
            <b>{Math.round(s.volume * 100)}%</b>
          </label>

          <div className="section-title">Pintu & sistem</div>
          <Toggle label="Pintu otomatis" desc="Terbuka saat kursor/jari mendekat" on={s.doorAuto} onChange={(v) => studio.set({ doorAuto: v, doorOpen: false })} />
          <div className="info-actions">
            <button className={'hud-btn' + (s.doorOpen ? ' active' : '')} onClick={() => (studio.set({ doorOpen: !s.doorOpen, doorAuto: false }), notify(s.doorOpen ? 'Pintu ditutup' : 'Pintu dibuka'))}>
              {s.doorOpen ? 'Tutup pintu' : 'Buka pintu'}
            </button>
            <button className={'hud-btn' + (s.systemOnline ? ' active' : '')} onClick={() => (studio.set({ systemOnline: !s.systemOnline }), notify(s.systemOnline ? 'Sistem dimatikan' : 'Sistem ONLINE'))}>
              {s.systemOnline ? 'Shutdown sistem' : 'Boot sistem'}
            </button>
            <button className="hud-btn" onClick={() => (cameraCommands.reset(), close())}>
              Reset kamera
            </button>
          </div>

          <div className="section-title">Kontrol</div>
          <ul className="help">
            <li>
              <b>Putar</b> seret mouse kiri · 1 jari
            </li>
            <li>
              <b>Zoom</b> scroll · cubit 2 jari
            </li>
            <li>
              <b>Geser</b> klik kanan · 2 jari digeser
            </li>
            <li>
              <b>Pilih</b> klik/tap meja, monitor, kursi, sofa, TV, pintu, lampu, robot atau lantai ruangan
            </li>
            <li>
              <b>Tutup panel</b> Esc · tombol ✕
            </li>
          </ul>
        </div>
      </section>
    </div>
  )
}
