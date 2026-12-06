import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/ui/icons'
import { checkPlan, planOf, rebuildPlan, scenesFromSources, timeline } from '../production/build'
import { dims, ENGINE, FORMATS, fmtBytes, MUSIC, RESOLUTIONS, TRANSITIONS } from '../production/catalog'
import { blobUrl, playMusicPreview, uploadSceneMedia, uploadVoiceRecording } from '../production/media'
import type { TransitionId, VideoPlan, VideoScene, VideoSettings } from '../production/types'
import { mmss } from '../script/estimate'
import { createProduction, notify, saveVideoPlan, usePM } from '../pmStore'
import type { DeptId, Project, ResultDoc, Task } from '../types'
import { useAudioSettings, VoiceControls } from './AudioStudio'
import { PlanPreview } from './PlanPreview'
import { JobPanel, RenderHow } from './ProdShared'
import { StoryboardPanel } from './Storyboard'
import { ACTS, autoK3d, CAMS, FXS, MOODS, PLACES, PROPS, TRANS, resolveWorld, ROLES, sanitizeKartun, TAG_COLORS, WORLD_PICKS, WORLDS } from '../production/kartun'
import type { CastMember, K3dScene } from '../production/kartun'

/** teks yang diucapkan saja: petunjuk [jeda], *tebal* dsb dibuang */
export const voText = (t: string) => t.replace(/\[[^\]]*\]/g, ' ').replace(/[*_]/g, '').replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim()

/** salin ke papan klip; cadangan untuk Safari iPhone bila clipboard API ditolak */
async function copyText(t: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = t
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, t.length)
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    return ok
  }
}

/**
 * Naskah Voice Over: teks narasi terpisah (siap disalin) + tombol unggah voice over sendiri.
 * Rekaman yang diunggah otomatis dipakai sebagai narasi (dipotong per adegan saat render).
 */
function VoiceOverPanel({ plan, locked, onChange }: { plan: VideoPlan; locked: boolean; onChange: (p: Partial<VideoSettings>) => void }) {
  const [busy, setBusy] = useState('')
  const [tips, setTips] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const ov = plan.settings.ownVoice
  const own = plan.settings.voiceSource === 'rekaman'
  const lines = plan.scenes.filter((s) => s.include && voText(s.narration)).map((s) => ({ key: s.key, label: s.label, text: voText(s.narration) }))
  const all = lines.map((l) => l.text).join('\n\n')
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0)
  const pick = async (f?: File) => {
    if (!f) return
    try {
      const o = await uploadVoiceRecording(f, setBusy)
      onChange({ voice: true, voiceSource: 'rekaman', ownVoice: o })
      notify('Voice over Anda tersimpan dan akan dipakai saat render')
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy('')
      if (file.current) file.current.value = ''
    }
  }
  const copy = async (t: string, what: string) => {
    if (await copyText(t)) notify(`${what} disalin`)
    else notify('Gagal menyalin – tekan lama teksnya lalu pilih Salin', 'err')
  }
  return (
    <div className="ov-panel" id="vo-panel" data-vo-panel>
      <div className="ov-head">
        <b>📝 Naskah Storytelling (untuk Voice Over / TTS)</b>
        <button className="pm-btn sm" onClick={() => copy(all, 'Seluruh naskah')} data-vo-copy-all><Icon name="copy" size={13} /> Salin semua</button>
      </div>
      <small className="pm-muted">Hanya kalimat yang dibacakan (tanpa petunjuk adegan) · {lines.length} bagian · {words} kata · ±{Math.round(words / 2.3)} dtk dibaca santai</small>
      <div className="ov-script" data-vo-script>
        {lines.map((l, i) => (
          <div className="ov-line" key={l.key} data-vo-line>
            <span>{i + 1}</span>
            <p>{l.text}</p>
            <button className="pm-btn ghost sm" onClick={() => copy(l.text, `Bagian ${i + 1}`)} aria-label={`Salin bagian ${i + 1}`} data-vo-copy={i + 1}><Icon name="copy" size={12} /></button>
          </div>
        ))}
      </div>

      <div className="ov-up">
        <b>🎙️ Voice over sendiri</b>
        <input ref={file} type="file" accept="audio/*,video/*,.m4a,.mp3,.wav,.aac,.mp4,.mov" hidden onChange={(e) => pick(e.target.files?.[0])} data-own-input />
        <div className="ov-actions">
          <button className="pm-btn sm primary" disabled={locked || !!busy} onClick={() => file.current?.click()} data-own-upload>
            <Icon name="upload" size={13} /> {busy || (ov ? 'Ganti voice over' : 'Upload voice over')}
          </button>
          <button className="pm-btn ghost sm" onClick={() => setTips(!tips)} data-vo-tips>{tips ? 'Tutup cara rekam' : 'Cara rekam'}</button>
        </div>
        {tips && (
          <ol className="ov-steps">
            <li><b>Pakai TTS sendiri?</b> Tekan <b>Salin semua</b> → tempel ke aplikasi/situs TTS Anda → unduh hasilnya (MP3/WAV) → tekan <b>Upload voice over</b>. Paragraf kosong di antara bagian membantu TTS memberi jeda.</li>
            <li><b>Rekam suara sendiri?</b> Salin naskah di atas, buka <b>Memo Suara</b> (atau aplikasi rekam lain) di iPhone.</li>
            <li>Baca dari awal sampai akhir, beri <b>jeda ±1 detik</b> tiap pindah nomor – NEO memotong rekaman di jeda terdekat (dihitung dari jumlah kata tiap bagian), jadi jeda pendek dari TTS pun cukup.</li>
            <li>Bagikan rekaman → <b>Simpan ke File</b>, lalu tekan <b>Upload voice over</b>. MP3/M4A/WAV, 2 dtk–15 mnt, maks 20 MB.</li>
          </ol>
        )}
        {ov ? (
          <div className="ov-file" data-own-file>
            <span>✅ {ov.name} · {ov.durationSec.toFixed(1)} dtk · {fmtBytes(ov.sizeBytes)}</span>
            <audio controls preload="none" src={blobUrl(ov.assetId)} />
            {!locked && <button className="pm-btn ghost sm" onClick={() => onChange({ voiceSource: 'ai', ownVoice: null })} data-own-remove>Lepas (pakai Suara AI)</button>}
          </div>
        ) : (
          <small className="pm-muted" data-vo-state>{own ? '⚠ Anda memilih "Rekaman saya" tapi belum mengunggah voice over.' : 'Belum ada – video memakai Suara AI. Setelah diunggah, voice over Anda yang dipakai.'}</small>
        )}
      </div>
    </div>
  )
}

/** pengaturan adegan Kartun 3D: lokasi, kamera, cahaya, tokoh, label */
function K3dEditor({ k, auto, onChange, locked }: { k: K3dScene; auto: boolean; onChange: (k: K3dScene | undefined) => void; locked: boolean }) {
  const set = (p: Partial<K3dScene>) => onChange({ ...k, ...p })
  const setCast = (i: number, c: Partial<CastMember>) => set({ cast: k.cast.map((x, j) => (j === i ? { ...x, ...c } : x)) })
  return (
    <div className="k3d" data-k3d>
      <div className="vd-grid">
        <label className="pm-field">
          <span>Lokasi 3D</span>
          <select value={k.place} disabled={locked} onChange={(e) => set({ place: e.target.value as K3dScene['place'] })} data-k3d-place>
            {WORLDS.map((w) => (
              <optgroup key={w.id} label={w.label}>
                {PLACES.filter((p) => p.world === w.id).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </optgroup>
            ))}
            <optgroup label="Umum (semua cerita)">
              {PLACES.filter((p) => p.world === 'umum').map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </optgroup>
          </select>
        </label>
        <label className="pm-field">
          <span>Kamera</span>
          <select value={k.cam} disabled={locked} onChange={(e) => set({ cam: e.target.value as K3dScene['cam'] })} data-k3d-cam>
            {CAMS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label className="pm-field">
          <span>Transisi masuk</span>
          <select value={k.trans ?? 'potong'} disabled={locked} onChange={(e) => set({ trans: e.target.value as K3dScene['trans'] })} data-k3d-trans>
            {TRANS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      </div>
      <div className="k3d-row">
        <button className={'pm-choice sm' + (k.light === 'day' ? ' on' : '')} disabled={locked} onClick={() => set({ light: 'day' })} data-k3d-light="day">Siang</button>
        <button className={'pm-choice sm' + (k.light === 'golden' ? ' on' : '')} disabled={locked} onClick={() => set({ light: 'golden' })} data-k3d-light="golden">Senja</button>
        <label className="k3d-snow"><input type="checkbox" checked={!!k.snow} disabled={locked} onChange={(e) => set({ snow: e.target.checked })} data-k3d-snow /> Salju turun</label>
      </div>
      <div className="pm-choices" data-k3d-fxs>
        <button className={'pm-choice sm' + (!k.fx ? ' on' : '')} disabled={locked} onClick={() => set({ fx: null })} data-k3d-fx="">Cerah</button>
        {FXS.map((f) => (
          <button key={f.id} className={'pm-choice sm' + (k.fx === f.id ? ' on' : '')} disabled={locked} onClick={() => set({ fx: f.id })} data-k3d-fx={f.id}>{f.label}</button>
        ))}
      </div>
      <div className="pm-field">
        <span>Objek cerita di adegan</span>
        <div className="pm-choices" data-k3d-props>
          {PROPS.map((o) => {
            const on = !!k.props?.includes(o.id)
            return (
              <button key={o.id} className={'pm-choice sm' + (on ? ' on' : '')} disabled={locked} onClick={() => set({ props: on ? (k.props ?? []).filter((x) => x !== o.id) : [...(k.props ?? []), o.id].slice(-4) })} data-k3d-prop={o.id}>{o.label}</button>
            )
          })}
        </div>
        {k.props?.includes('kapal') && !['pantai', 'pantai-karang', 'laut', 'es-kapal'].includes(k.place) && <small className="pm-muted">Kapal hanya tampak di lokasi pantai/laut.</small>}
      </div>
      <div className="k3d-cast">
        <span className="pm-muted">Tokoh ({k.cast.length}/5)</span>
        {k.cast.map((c, i) => (
          <div key={i} className="k3d-member" data-k3d-member={i}>
            <input value={c.name ?? ''} disabled={locked} placeholder="Nama (opsional)" maxLength={24} onChange={(e) => setCast(i, { name: e.target.value || undefined })} aria-label="Nama tokoh" data-k3d-name />
            <select value={c.who} disabled={locked} onChange={(e) => setCast(i, { who: e.target.value as CastMember['who'] })} aria-label="Tokoh">
              {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <select value={c.mood} disabled={locked} onChange={(e) => setCast(i, { mood: e.target.value as CastMember['mood'] })} aria-label="Ekspresi">
              {MOODS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <select value={c.act} disabled={locked} onChange={(e) => setCast(i, { act: e.target.value as CastMember['act'] })} aria-label="Gerakan">
              {ACTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            {!locked && <button className="pm-btn sm ghost" onClick={() => set({ cast: k.cast.filter((_, j) => j !== i) })} aria-label="Hapus tokoh" data-k3d-del><Icon name="trash" size={13} /></button>}
          </div>
        ))}
        {!locked && k.cast.length < 5 && (
          <button className="pm-btn sm" onClick={() => set({ cast: [...k.cast, { who: k.cast[0]?.who ?? 'penjelajah', mood: 'netral', act: 'diam' }] })} data-k3d-add>
            <Icon name="plus" size={13} /> Tokoh
          </button>
        )}
      </div>
      <div className="k3d-row">
        <input className="pm-input" value={k.tag?.text ?? ''} disabled={locked} placeholder="Label di layar (mis. TAHUN 1946)" maxLength={28}
          onChange={(e) => set({ tag: e.target.value ? { text: e.target.value.toUpperCase(), color: k.tag?.color ?? 'kuning' } : null })} data-k3d-tag />
        {k.tag && TAG_COLORS.map((c) => (
          <button key={c.id} className={'k3d-dot' + (k.tag?.color === c.id ? ' on' : '')} style={{ background: c.bg }} disabled={locked} onClick={() => set({ tag: { text: k.tag!.text, color: c.id } })} aria-label={'Warna ' + c.label} data-k3d-tagcolor={c.id} />
        ))}
      </div>
      <small className="pm-muted">{auto ? 'Diatur otomatis dari isi adegan – ubah sesuka Anda.' : 'Diatur manual.'}
        {!auto && !locked && <button className="pm-btn sm ghost" onClick={() => onChange(undefined)} data-k3d-auto>Kembalikan otomatis</button>}
      </small>
    </div>
  )
}

const d1 = (x: number) => x.toFixed(1).replace('.', ',')

function SceneRow({ s, n, first, last, info, onChange, onMove, locked, k3dAuto }: {
  k3dAuto?: K3dScene
  s: VideoScene
  n: number
  first: boolean
  last: boolean
  info?: { dur: number; vo: number; extended: boolean }
  onChange: (s: VideoScene) => void
  onMove: (dir: -1 | 1) => void
  locked: boolean
}) {
  const [up, setUp] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setUp(true)
    try {
      const m = await uploadSceneMedia(f)
      onChange({ ...s, media: m })
      notify('Media adegan diunggah')
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setUp(false)
      if (file.current) file.current.value = ''
    }
  }
  return (
    <div className={'vd-scene' + (s.include ? '' : ' off')} data-vscene={s.key}>
      <div className="vd-scene-head">
        <span className="vd-n">{n}</span>
        <b>{s.label}</b>
        <label className="vd-inc">
          <input type="checkbox" checked={s.include} disabled={locked} onChange={(e) => onChange({ ...s, include: e.target.checked })} data-include /> Sertakan
        </label>
        <button className="pm-btn sm ghost" disabled={first || locked} onClick={() => onMove(-1)} aria-label="Naikkan" data-move-up>
          <Icon name="up" size={14} />
        </button>
        <button className="pm-btn sm ghost" disabled={last || locked} onClick={() => onMove(1)} aria-label="Turunkan" data-move-down>
          <Icon name="down" size={14} />
        </button>
      </div>
      {s.include && (
        <div className="vd-scene-body">
          {k3dAuto ? (
            <K3dEditor k={s.k3d ?? k3dAuto} auto={!s.k3d} locked={locked} onChange={(k) => onChange({ ...s, k3d: k })} />
          ) : (
          <div className="vd-media">
            {s.media ? (
              <>
                {s.media.type === 'video' ? <video src={blobUrl(s.media.assetId)} muted playsInline preload="metadata" /> : <img src={blobUrl(s.media.assetId)} alt="" />}
                <small>{s.media.name} · {fmtBytes(s.media.sizeBytes)}</small>
                {!locked && (
                  <button className="pm-btn sm ghost" onClick={() => onChange({ ...s, media: null })} data-remove-media>Lepas</button>
                )}
              </>
            ) : (
              <div className="vd-card" title="Tanpa klip: dirender sebagai kartu teks">
                <small>Kartu teks</small>
                <b>{s.onScreen || s.narration.slice(0, 60)}</b>
              </div>
            )}
            {!locked && (
              <>
                <input ref={file} type="file" accept="video/mp4,video/webm,image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} data-media-input />
                <button className="pm-btn sm" disabled={up} onClick={() => file.current?.click()} data-upload-media>
                  <Icon name="upload" size={13} /> {up ? 'Mengunggah…' : s.media ? 'Ganti' : 'Klip/gambar'}
                </button>
              </>
            )}
          </div>
          )}
          <div className="vd-fields">
            <div className="vd-grid">
              <label className="pm-field">
                <span>Durasi (dtk)</span>
                <input type="number" min={1} max={120} step={0.5} value={s.duration} disabled={locked} onChange={(e) => onChange({ ...s, duration: Math.max(1, Math.min(120, Number(e.target.value) || 1)) })} data-duration />
              </label>
              {!k3dAuto && <label className="pm-field">
                <span>Transisi masuk</span>
                <select value={s.transition} disabled={first || locked} onChange={(e) => onChange({ ...s, transition: e.target.value as TransitionId })} data-transition>
                  {TRANSITIONS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>}
            </div>
            <p className="vd-narr"><b>Narasi:</b> {s.narration || <i>—</i>}</p>
            <label className="pm-field">
              <span>Subtitle (kosong = sama dengan narasi)</span>
              <textarea rows={2} value={s.subtitle} disabled={locked} placeholder={s.narration} onChange={(e) => onChange({ ...s, subtitle: e.target.value.slice(0, 600) })} data-subtitle />
            </label>
            {info && (
              <small className={info.extended ? 'vd-warn' : 'pm-muted'} data-scene-info>
                VO ± {d1(info.vo)} dtk · tampil {d1(info.dur)} dtk{info.extended ? ' – diperpanjang otomatis agar voice over tidak terpotong' : ''}
              </small>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** STEP 11 – Studio Video: susun adegan, gabungkan klip + VO + subtitle + musik → MP4 nyata (dirender di cloud) */
export function VideoStudio({ project, results, onOpenDept }: { project: Project; task: Task; doc: ResultDoc | undefined; results: Partial<Record<DeptId, ResultDoc>>; onOpenDept?: (d: DeptId) => void }) {
  const [a, setA] = useAudioSettings(project)
  const initial = useMemo(() => planOf(project, results), [project.videoPlan, results]) // eslint-disable-line react-hooks/exhaustive-deps
  const [plan, setPlan] = useState<VideoPlan | null>(initial)
  const dirty = useRef(false)
  const timer = useRef(0)
  const savedKey = JSON.stringify(project.videoPlan ?? null)
  // terima perubahan dari perangkat lain bila tidak sedang mengedit
  useEffect(() => {
    if (!dirty.current) setPlan(initial)
  }, [savedKey, initial]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = usePM((s) => s.production)
  const jobs = useMemo(() => all.filter((j) => j.projectId === project.id && j.kind === 'video'), [all, project.id])
  const pending = jobs.find((j) => j.status === 'queued' || j.status === 'running')
  const [busy, setBusy] = useState(false)
  const [musicStop, setMusicStop] = useState<(() => void) | null>(null)
  useEffect(() => () => musicStop?.(), [musicStop])
  const locked = !!project.completedAt
  const src = useMemo(() => scenesFromSources(project, results), [project, results])

  const update = (p: VideoPlan) => {
    setPlan(p)
    dirty.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      saveVideoPlan(project.id, p).finally(() => (dirty.current = false))
    }, 700)
  }
  const flush = async (p: VideoPlan) => {
    window.clearTimeout(timer.current)
    await saveVideoPlan(project.id, p)
    dirty.current = false
  }

  if (!plan)
    return (
      <section className="pd-studio" data-video-studio>
        <header className="pd-head">
          <b><Icon name="film" size={16} /> Studio Video · penggabungan & ekspor MP4</b>
        </header>
        <div className="pm-empty sm" data-no-script>
          Belum ada naskah/storyboard. Adegan video disusun dari naskah (dan storyboard Produksi Visual bila ada).
          {onOpenDept && <button className="pm-btn sm" onClick={() => onOpenDept('naskah')}>Buka Naskah</button>}
        </div>
      </section>
    )

  const tl = timeline(plan, a)
  const info = new Map(tl.items.map((it) => [it.scene.key, it]))
  const set = (patch: Partial<VideoSettings>) => update({ ...plan, settings: { ...plan.settings, ...patch } })
  const setScene = (i: number, s: VideoScene) => update({ ...plan, scenes: plan.scenes.map((x, k) => (k === i ? s : x)) })
  const move = (i: number, dir: -1 | 1) => {
    const sc = [...plan.scenes]
    const j = i + dir
    if (j < 0 || j >= sc.length) return
    ;[sc[i], sc[j]] = [sc[j], sc[i]]
    update({ ...plan, scenes: sc })
  }
  const outdated = (src.storyboardV ?? src.scriptV) !== (plan.storyboardV ?? plan.scriptV) && src.scenes.length > 0
  const err = checkPlan(plan)
  const withMedia = plan.scenes.filter((s) => s.include && s.media).length
  const kartun = plan.settings.style === 'kartun3d' ? sanitizeKartun(plan.settings.kartun, project.name.toUpperCase()) : null
  const incl = plan.scenes.filter((s) => s.include)
  const storyWorld = resolveWorld(kartun?.world, incl)

  const render = async (p: VideoPlan = plan) => {
    if (err) return notify(err, 'err')
    setBusy(true)
    try {
      await flush(p)
      await createProduction('video', project.id, { title: project.name, audio: a, plan: p, scriptV: p.scriptV ?? null })
    } catch (e) {
      notify((e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="pd-studio" data-video-studio>
      <header className="pd-head">
        <b><Icon name="film" size={16} /> Studio Video · penggabungan & ekspor MP4</b>
        <small>{ENGINE.video} · {ENGINE.where}</small>
      </header>
      <div className="pm-muted" data-plan-source>
        Adegan dari {plan.storyboardV ? `storyboard v${plan.storyboardV}` : `naskah v${plan.scriptV ?? '?'}`} · {plan.scenes.filter((s) => s.include).length}/{plan.scenes.length} adegan · {withMedia} dengan klip/gambar · durasi ± {mmss(tl.total)}
      </div>
      {outdated && !locked && (
        <div className="pm-error warn" data-plan-outdated>
          Naskah/storyboard sudah berubah sejak rencana ini disusun.
          <button className="pm-btn sm" onClick={() => { const p = rebuildPlan(project, results, plan); if (p) { update(p); notify('Adegan disusun ulang (klip & subtitle dipertahankan)') } }} data-rebuild-plan>
            Susun ulang adegan
          </button>
        </div>
      )}

      {kartun && (
        <StoryboardPanel projectId={project.id} plan={plan} locked={locked} err={err} pending={!!pending}
          onApprove={async () => { const p = { ...plan, director: plan.director ? { ...plan.director, approvedAt: Date.now() } : plan.director }; setPlan(p); await render(p) }} />
      )}
      {(plan.settings.voice || kartun) && <VoiceOverPanel plan={plan} locked={locked} onChange={set} />}

      <div className="vd-settings">
        <div className="pm-field" data-style-pick>
          <span>Gaya visual</span>
          <div className="pm-choices">
            <button className={'pm-choice sm' + (!kartun ? ' on' : '')} disabled={locked} onClick={() => set({ style: 'standar', kartun: undefined })} data-style="standar">
              Standar <small>klip/gambar + kartu teks</small>
            </button>
            <button className={'pm-choice sm' + (kartun ? ' on' : '')} disabled={locked} onClick={() => set({ style: 'kartun3d', kartun: sanitizeKartun(plan.settings.kartun, project.name.toUpperCase()), formats: ['9:16'], resolution: '1080p' })} data-style="kartun3d">
              Kartun 3D <small>dunia 3D + tokoh NEO (blangkon, syal)</small>
            </button>
          </div>
        </div>
        {kartun && (
          <div className="k3d-set" data-k3d-settings>
            <div className="pm-field">
              <span>Dunia cerita</span>
              <div className="pm-choices">
                {WORLD_PICKS.map((w) => (
                  <button key={w.id} className={'pm-choice sm' + (kartun.world === w.id ? ' on' : '')} disabled={locked} onClick={() => set({ kartun: { ...kartun, world: w.id } })} data-world={w.id}>{w.label}</button>
                ))}
              </div>
              {kartun.world === 'otomatis' && <small className="pm-muted" data-world-auto>Terdeteksi dari cerita: <b>{WORLDS.find((w) => w.id === storyWorld)?.label}</b> – lokasi, tokoh & kamera tiap adegan dipilih otomatis.</small>}
            </div>
            <div className="vd-grid">
              <label className="pm-field"><span>Label topik (pita merah)</span><input className="pm-input" value={kartun.topic} maxLength={30} disabled={locked} onChange={(e) => set({ kartun: { ...kartun, topic: e.target.value.toUpperCase() } })} placeholder="MISTERI ANTARTIKA" data-k3d-topic /></label>
              <label className="pm-field"><span>Judul pembuka baris 1</span><input className="pm-input" value={kartun.hookA} maxLength={26} disabled={locked} onChange={(e) => set({ kartun: { ...kartun, hookA: e.target.value.toUpperCase() } })} placeholder="ADA DUNIA LAIN" data-k3d-hooka /></label>
              <label className="pm-field"><span>Baris 2 (kuning)</span><input className="pm-input" value={kartun.hookB} maxLength={26} disabled={locked} onChange={(e) => set({ kartun: { ...kartun, hookB: e.target.value.toUpperCase() } })} placeholder="DI BALIK ES?" data-k3d-hookb /></label>
            </div>
            <small className="pm-muted">Video Kartun 3D dibuat tegak 9:16 (Shorts, Reels, TikTok) 1080×1920. Render ± 1–2 menit per 10 detik video.</small>
          </div>
        )}
        {!kartun && (<>
        <div className="pm-field">
          <span>Format ekspor (MP4)</span>
          <div className="pm-choices">
            {FORMATS.map((f) => {
              const on = plan.settings.formats.includes(f.id)
              const d = dims(f.id, plan.settings.resolution)
              return (
                <button key={f.id} className={'pm-choice sm' + (on ? ' on' : '')} disabled={locked} onClick={() => set({ formats: on ? plan.settings.formats.filter((x) => x !== f.id) : [...plan.settings.formats, f.id] })} data-format={f.id}>
                  {f.label} · {d.w}×{d.h} <small>{f.use}</small>
                </button>
              )
            })}
          </div>
        </div>
        <div className="pm-field">
          <span>Resolusi</span>
          <div className="pm-choices">
            {RESOLUTIONS.map((r) => (
              <button key={r.id} className={'pm-choice sm' + (plan.settings.resolution === r.id ? ' on' : '')} disabled={locked} onClick={() => set({ resolution: r.id })} data-res={r.id}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        </>)}
        <div className="vd-toggles">
          <label><input type="checkbox" checked={plan.settings.voice} disabled={locked} onChange={(e) => set({ voice: e.target.checked })} data-opt-voice /> Voice over (TTS)</label>
          <label><input type="checkbox" checked={plan.settings.subtitles} disabled={locked} onChange={(e) => set({ subtitles: e.target.checked })} data-opt-subs /> Subtitle (dibakar ke video + SRT)</label>
        </div>
        <div className="pm-field">
          <span>Musik latar (orisinal, bebas royalti)</span>
          <div className="pm-choices">
            {MUSIC.map((m) => (
              <button key={m.id} className={'pm-choice sm' + (plan.settings.music === m.id ? ' on' : '')} disabled={locked} onClick={() => (musicStop?.(), setMusicStop(null), set({ music: m.id }))} title={m.desc} data-music={m.id}>
                {m.label}
              </button>
            ))}
          </div>
          {plan.settings.music !== 'none' && (
            <div className="vd-music">
              <label>
                Volume {plan.settings.musicVolume}%
                <input type="range" min={5} max={60} step={5} value={plan.settings.musicVolume} disabled={locked} onChange={(e) => set({ musicVolume: Number(e.target.value) })} data-music-vol />
              </label>
              <button className="pm-btn sm" onClick={() => (musicStop ? (musicStop(), setMusicStop(null)) : setMusicStop(() => playMusicPreview(plan.settings.music, plan.settings.musicVolume)))} data-music-preview>
                <Icon name={musicStop ? 'stop' : 'play'} size={13} /> {musicStop ? 'Hentikan' : 'Dengar contoh'}
              </button>
            </div>
          )}
          <small className="pm-muted">{ENGINE.music}. Volume otomatis turun saat narasi berbicara.</small>
        </div>
        {plan.settings.voice && (
          <div className="pm-field" data-voice-source>
            <span>Suara narasi</span>
            <div className="pm-choices">
              <button className={'pm-choice sm' + (plan.settings.voiceSource !== 'rekaman' ? ' on' : '')} disabled={locked} onClick={() => set({ voiceSource: 'ai', ownVoice: null })} data-voice-src="ai">Suara AI</button>
              <button className={'pm-choice sm' + (plan.settings.voiceSource === 'rekaman' ? ' on' : '')} disabled={locked} onClick={() => set({ voiceSource: 'rekaman' })} data-voice-src="rekaman">Rekaman saya 🎙️</button>
            </div>
          </div>
        )}
        {plan.settings.voice && plan.settings.voiceSource === 'rekaman' && <small className="pm-muted" data-vo-hint>{plan.settings.ownVoice ? '✅ Memakai voice over Anda (lihat panel Naskah Voice Over di atas).' : '⬆ Unggah voice over Anda di panel Naskah Voice Over di atas.'}</small>}
        {plan.settings.voice && plan.settings.voiceSource !== 'rekaman' && <VoiceControls value={a} onChange={setA} disabled={locked} />}
      </div>

      <div className="vd-timeline" aria-label="Linimasa" data-timeline>
        {tl.items.map((it) => (
          <span key={it.scene.key} style={{ flexGrow: it.dur }} className={it.scene.media ? 'm' : ''} title={`${it.n}. ${it.scene.label} · ${d1(it.dur)} dtk`}>
            {it.n}
          </span>
        ))}
      </div>

      <div className="vd-scenes">
        {plan.scenes.map((s, i) => (
          <SceneRow key={s.key} s={s} n={i + 1} first={i === 0} last={i === plan.scenes.length - 1} info={info.get(s.key)} locked={locked} k3dAuto={kartun ? autoK3d(s, Math.max(0, incl.indexOf(s)), incl.length, storyWorld) : undefined} onChange={(x) => setScene(i, x)} onMove={(d) => move(i, d)} />
        ))}
      </div>

      <PlanPreview plan={plan} audio={a} />

      {(
        <div className="pm-actions">
          {locked && <span className="pm-muted">Proyek sudah selesai – pengaturan terkunci, tetapi video tetap bisa dirender.</span>}
          {err && <span className="vd-warn" data-plan-error>{err}</span>}
          <button className="pm-btn primary" disabled={busy || !!pending || !!err} onClick={() => render()} data-render-video>
            <Icon name="film" size={14} /> {pending ? 'Render menunggu Claude…' : kartun ? 'Render Kartun 3D (9:16, 1080p)' : `Render MP4 (${plan.settings.formats.join(' + ') || '—'}, ${plan.settings.resolution})`}
          </button>
        </div>
      )}
      {!jobs.length && <RenderHow />}
      {jobs.slice(0, 3).map((j) => (
        <JobPanel key={j.id} job={j} />
      ))}
    </section>
  )
}
