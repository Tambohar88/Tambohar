import { ROBOTS } from '../../config/robots'
import { Icon } from '../../components/ui/icons'
import { MEDIA_INTEGRATIONS, mediaStatus } from '../ai/integrations'
import { DEPARTMENTS } from '../departments'
import { usePM } from '../pmStore'
import { ProviderPill, useAIStatus } from './common'

/** Peta modular: departemen → robot penanggung jawab → penyedia AI teks + integrasi media, lengkap dengan statusnya. */
export function Integrations() {
  const ai = useAIStatus()
  const repo = usePM((s) => s.repo)
  const warning = usePM((s) => s.warning)
  const queued = usePM((s) => s.research.filter((r) => r.status === 'queued').length)
  return (
    <div className="pm-integrations">
      <section className="pm-box">
        <h4>Sistem</h4>
        <div className="pm-sys-row">
          <span className="pm-sys-ico"><Icon name="cloud" size={18} /></span>
          <div>
            <b>Penyimpanan: {repo?.label ?? 'menghubungkan…'}</b>
            <small>{repo?.detail}</small>
            {warning && <small className="warn">{warning}</small>}
          </div>
          <span className={'pm-pill ' + (repo ? (repo.kind === 'local' ? 'warn' : 'ok') : 'warn')} data-repo={repo?.kind}>
            <span className="dot" />
            {repo ? (repo.kind === 'local' ? 'Lokal' : 'Aktif') : '…'}
          </span>
        </div>
        <div className="pm-sys-row">
          <span className="pm-sys-ico"><Icon name="spark" size={18} /></span>
          <div>
            <b>AI teks: Claude (akun Anda)</b>
            <small>{ai.detail}</small>
          </div>
          <ProviderPill status={ai} />
        </div>
      </section>

      <section className="pm-box" data-research-engine>
        <h4>Departemen Riset (STEP 8)</h4>
        <div className="pm-sys-row">
          <span className="pm-sys-ico"><Icon name="search" size={18} /></span>
          <div>
            <b>Mesin riset: Claude di percakapan + pencarian web sungguhan</b>
            <small>Claude di dalam aplikasi tidak memiliki akses internet, jadi aplikasi tidak pernah mengarang riset. Permintaan riset disimpan di database, lalu Claude (chat/Claude Code) mencari di web dan menulis hasil beserta tautan sumbernya. {queued ? `${queued} permintaan menunggu.` : ''}</small>
          </div>
          <span className="pm-pill ok" data-state="manual-trigger"><span className="dot" />Lewat chat Claude</span>
        </div>
      </section>

      <section className="pm-box">
        <h4>Departemen</h4>
        <div className="pm-dept-list">
          {DEPARTMENTS.map((d) => {
            const robot = ROBOTS.find((r) => r.id === d.robot)!
            return (
              <div key={d.id} className="pm-dept" style={{ ['--c' as string]: d.color }} data-dept={d.id}>
                <div className="pm-dept-head">
                  <span className="pm-dept-ico"><Icon name={d.icon} size={18} /></span>
                  <div>
                    <b>{d.name}</b>
                    <small>{d.mission} · PJ: {robot.name}</small>
                  </div>
                </div>
                <div className="pm-dept-links">
                  <div className="pm-link-row">
                    <span>Teks · {d.deliverable}</span>
                    <ProviderPill status={ai} prefix="Claude" />
                  </div>
                  {d.media.map((m) => {
                    const meta = MEDIA_INTEGRATIONS.find((x) => x.id === m)!
                    return (
                      <div className="pm-link-row" key={m}>
                        <span>{meta.name}</span>
                        <ProviderPill status={mediaStatus(m)} />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="pm-box">
        <h4>Integrasi API media</h4>
        <p className="pm-muted">
          Antarmuka integrasi sudah disiapkan (<code>src/pm/ai/integrations.ts</code>). Belum ada API yang tersambung, jadi fitur ini dinonaktifkan – tidak ada hasil simulasi. API key wajib lewat server perantara, tidak disimpan di halaman.
        </p>
        {MEDIA_INTEGRATIONS.map((m) => (
          <div className="pm-sys-row" key={m.id} data-media={m.id}>
            <span className="pm-sys-ico"><Icon name="link" size={18} /></span>
            <div>
              <b>{m.name}</b>
              <small>{m.purpose} · butuh: {m.needs}</small>
            </div>
            <ProviderPill status={mediaStatus(m.id)} />
          </div>
        ))}
      </section>
    </div>
  )
}
