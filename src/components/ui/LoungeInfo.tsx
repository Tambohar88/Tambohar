import { useEffect, useState } from 'react'
import { LOUNGE, RELAX } from '../../config/lounge'
import {
  BREW_SECONDS,
  brewCoffee,
  cameraCommands,
  rumbleController,
  studio,
  toggleController,
  useStudio,
  type Drink,
  type LoungeLight,
  type RelaxLight,
} from '../../state/store'
import { LOUNGE_LIGHT_INFO, RELAX_LIGHT_INFO } from '../lounge/lights'

const focusLounge = () => cameraCommands.focusPoint(-6.6, 3.7, 5)
const focusRelax = () => cameraCommands.focusPoint(6.2, 3.9, 5)

function Head({ kicker, title, status, tone }: { kicker: string; title: string; status: string; tone: 'ok' | 'off' | 'err' }) {
  return (
    <div className="info-head">
      <small>{kicker}</small>
      <h3>{title}</h3>
      <span className={'status ' + tone}>{status}</span>
    </div>
  )
}

function LoungeLightPicker() {
  const mode = useStudio((s) => s.loungeLight)
  return (
    <div className="swatches">
      {(Object.keys(LOUNGE_LIGHT_INFO) as LoungeLight[]).map((k) => {
        const [a, b] = LOUNGE_LIGHT_INFO[k].colors
        return (
          <button key={k} className={'swatch' + (mode === k ? ' active' : '')} onClick={() => studio.set({ loungeLight: k })}>
            <i style={{ background: k === 'off' ? '#222' : `linear-gradient(135deg, ${a}, ${b})` }} />
            {LOUNGE_LIGHT_INFO[k].label}
          </button>
        )
      })}
    </div>
  )
}

function RelaxLightPicker() {
  const mode = useStudio((s) => s.relaxLight)
  return (
    <div className="swatches">
      {(Object.keys(RELAX_LIGHT_INFO) as RelaxLight[]).map((k) => (
        <button key={k} className={'swatch' + (mode === k ? ' active' : '')} onClick={() => studio.set({ relaxLight: k })}>
          <i style={{ background: k === 'off' ? '#222' : RELAX_LIGHT_INFO[k].color }} />
          {RELAX_LIGHT_INFO[k].label}
        </button>
      ))}
    </div>
  )
}

function SofaInfo() {
  const mode = useStudio((s) => s.loungeLight)
  return (
    <>
      <Head kicker="Gaming Lounge" title="Sofa L Modular" status="5 dudukan" tone="ok" />
      <dl>
        <dt>Ukuran</dt>
        <dd>
          {(LOUNGE.sofa.main.x[1] - LOUNGE.sofa.ret.x[0]).toFixed(1)} × {(LOUNGE.sofa.main.z[1] - LOUNGE.sofa.main.z[0]).toFixed(1)} m · tinggi{' '}
          {LOUNGE.sofa.backH} m
        </dd>
        <dt>Dudukan</dt>
        <dd>3 menghadap TV + 2 di sisi L</dd>
        <dt>Bahan</dt>
        <dd>Kain abu-navy, piping putih, kaki krom</dd>
        <dt>Jarak TV</dt>
        <dd>±3 m (ideal untuk 85″)</dd>
        <dt>Underglow</dt>
        <dd>{LOUNGE_LIGHT_INFO[mode].label}</dd>
      </dl>
      <LoungeLightPicker />
      <div className="info-actions">
        <button className="hud-btn" onClick={focusLounge}>
          Fokus lounge
        </button>
      </div>
    </>
  )
}

function TvInfo() {
  const on = useStudio((s) => s.tvOn)
  const pads = useStudio((s) => s.controllers)
  return (
    <>
      <Head kicker="Gaming Lounge" title={`TV ${LOUNGE.tv.inch}″ + NEO CORE X`} status={on ? 'Menyala · NEO DRIFT' : 'Standby'} tone={on ? 'ok' : 'off'} />
      <dl>
        <dt>Layar</dt>
        <dd>
          {LOUNGE.tv.width} × {LOUNGE.tv.height} m · 8K 240 Hz
        </dd>
        <dt>Konsol</dt>
        <dd>NEO CORE X (desain original)</dd>
        <dt>Game</dt>
        <dd>NEO DRIFT — balap antariksa</dd>
        <dt>Pemain</dt>
        <dd>
          P1 {pads[0] ? '●' : '○'} · P2 {pads[1] ? '●' : '○'}
        </dd>
      </dl>
      <div className="info-actions">
        <button className={'hud-btn' + (on ? ' active' : '')} onClick={() => studio.set({ tvOn: !on })}>
          {on ? 'Matikan TV' : 'Nyalakan TV'}
        </button>
        <button className="hud-btn" onClick={focusLounge}>
          Fokus
        </button>
      </div>
      <small className="note">Klik TV atau konsol di 3D untuk menyalakan/mematikan.</small>
    </>
  )
}

function ControllerInfo({ index }: { index: 0 | 1 }) {
  const on = useStudio((s) => s.controllers[index])
  const [battery] = useState(() => (index === 0 ? 86 : 64))
  return (
    <>
      <Head kicker="Gaming Lounge" title={`Controller P${index + 1}`} status={on ? 'Terhubung' : 'Terputus'} tone={on ? 'ok' : 'off'} />
      <dl>
        <dt>Warna</dt>
        <dd>{index === 0 ? 'Putih · light bar cyan' : 'Hitam · light bar magenta'}</dd>
        <dt>Baterai</dt>
        <dd>{battery}%</dd>
        <dt>Koneksi</dt>
        <dd>Nirkabel ke NEO CORE X</dd>
      </dl>
      <div className="meter">
        <span>BAT</span>
        <div className="bar">
          <i style={{ width: battery + '%' }} />
        </div>
        <b>{battery}%</b>
      </div>
      <div className="info-actions">
        <button className={'hud-btn' + (on ? ' active' : '')} onClick={() => toggleController(index)}>
          {on ? 'Putuskan' : 'Hubungkan'}
        </button>
        <button className="hud-btn" onClick={() => rumbleController(index)}>
          Getarkan
        </button>
      </div>
    </>
  )
}

function CoffeeInfo() {
  const c = useStudio((s) => s.coffee)
  const [, tick] = useState(0)
  useEffect(() => {
    if (c.status !== 'brewing') return
    const id = window.setInterval(() => tick((n) => n + 1), 200)
    return () => window.clearInterval(id)
  }, [c.status])
  const progress = c.status === 'brewing' ? Math.min(100, Math.round(((performance.now() - c.startedAt) / 1000 / BREW_SECONDS) * 100)) : c.status === 'ready' ? 100 : 0
  const drinks: Drink[] = ['Espresso', 'Cappuccino', 'Latte']
  return (
    <>
      <Head
        kicker="Relaxing Corner"
        title="Mesin Kopi Espresso"
        status={c.status === 'brewing' ? `Menyeduh ${c.drink}…` : c.status === 'ready' ? `${c.drink} siap ☕` : 'Siap digunakan'}
        tone={c.status === 'brewing' ? 'off' : 'ok'}
      />
      <div className="meter">
        <span>Seduh</span>
        <div className="bar">
          <i style={{ width: progress + '%', transition: 'width 0.2s linear' }} />
        </div>
        <b>{progress}%</b>
      </div>
      <div className="swatches">
        {drinks.map((d) => (
          <button key={d} className={'swatch' + (c.drink === d ? ' active' : '')} disabled={c.status === 'brewing'} onClick={() => studio.set({ coffee: { ...c, drink: d } })}>
            {d}
          </button>
        ))}
      </div>
      <p className="lead">Cangkir diseduh hari ini: {c.cups}</p>
      <div className="info-actions">
        <button className="hud-btn active" disabled={c.status === 'brewing'} onClick={() => brewCoffee()}>
          {c.status === 'brewing' ? 'Sedang menyeduh…' : 'Seduh kopi'}
        </button>
        <button className="hud-btn" onClick={focusRelax}>
          Fokus
        </button>
      </div>
    </>
  )
}

function LightInfo({ area }: { area: 'lounge' | 'relax' }) {
  const lm = useStudio((s) => s.loungeLight)
  const rm = useStudio((s) => s.relaxLight)
  const off = area === 'lounge' ? lm === 'off' : rm === 'off'
  return (
    <>
      <Head
        kicker={area === 'lounge' ? 'Gaming Lounge' : 'Relaxing Corner'}
        title={area === 'lounge' ? 'Lampu RGB Lounge' : 'Lampu Hangat'}
        status={area === 'lounge' ? LOUNGE_LIGHT_INFO[lm].label : RELAX_LIGHT_INFO[rm].label}
        tone={off ? 'off' : 'ok'}
      />
      <p className="lead">
        {area === 'lounge'
          ? 'Mengatur bar LED dinding TV, speaker, underglow sofa, rak koleksi & lampu ruangan.'
          : `Mengatur lampu gantung, lampu lantai, LED rak buku & counter kopi. Dua kursi santai menghadap jendela ${RELAX.chairs.length > 1 ? 'besar' : ''} kota.`}
      </p>
      {area === 'lounge' ? <LoungeLightPicker /> : <RelaxLightPicker />}
      <div className="info-actions">
        <button className="hud-btn" onClick={area === 'lounge' ? focusLounge : focusRelax}>
          Fokus
        </button>
      </div>
      <small className="note">Tip: klik lampu di 3D untuk berganti warna berurutan.</small>
    </>
  )
}

/** Mengembalikan panel untuk objek STEP 3, atau null bila bukan objek lounge/relax. */
export function loungeInfoFor(id: string) {
  switch (id) {
    case 'sofa':
      return <SofaInfo />
    case 'tv':
      return <TvInfo />
    case 'controller-1':
      return <ControllerInfo index={0} />
    case 'controller-2':
      return <ControllerInfo index={1} />
    case 'coffee':
      return <CoffeeInfo />
    case 'lounge-light':
      return <LightInfo area="lounge" />
    case 'relax-light':
      return <LightInfo area="relax" />
    default:
      return null
  }
}
