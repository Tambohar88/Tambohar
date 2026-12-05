import { claudeUse, hasClaudeRuntime } from './runtime'
import { AIError, type ProviderStatus, type RunRequest, type RunResult, type TextAIProvider } from './types'

/** Bentuk minimal kapabilitas `sample` dari runtime artifact Claude. */
type SampleFn = ((
  input: string,
  opts: { onText?: (u: { text: string }) => void; signal?: AbortSignal; cache?: boolean; modelTier?: string },
) => Promise<{ text: string; truncated: boolean; modelTierApplied?: string }>)

/** Pesan galat Claude → bahasa pengguna. */
export function claudeErrorText(code: string): string {
  switch (code) {
    case 'not_granted': return 'Izin memakai Claude ditolak. Muat ulang halaman untuk meminta izin lagi.'
    case 'sampling_disabled': return 'Claude tidak tersedia untuk akun/organisasi ini.'
    case 'rate_limited': return 'Batas pemakaian Claude tercapai. Coba lagi nanti.'
    case 'session_expired': return 'Sesi login Claude berakhir. Silakan login ulang.'
    case 'refused': return 'Claude menolak permintaan ini. Ubah brief atau catatan revisinya.'
    case 'empty_completion': return 'Claude tidak menghasilkan teks. Coba sederhanakan permintaan.'
    case 'prompt_too_large': return 'Konteks proyek terlalu panjang. Persingkat brief atau hasil sebelumnya.'
    case 'cancelled': return 'Dihentikan.'
    case 'unavailable': return 'Claude tidak tersedia di lingkungan ini.'
    default: return 'Koneksi ke Claude gagal. Coba lagi.'
  }
}

/**
 * Penyedia AI NYATA: Claude melalui kapabilitas `sample` artifact – berjalan dengan akun Claude
 * pemilik (tanpa API key di halaman). Hanya aktif saat aplikasi dibuka dari claude.ai.
 */
export function createClaudeProvider(): TextAIProvider {
  let status: ProviderStatus = { state: 'checking', detail: 'Memeriksa koneksi Claude…' }
  let sample: SampleFn | null = null
  let notify = () => {}
  const set = (s: ProviderStatus) => {
    status = s
    notify()
  }
  return {
    id: 'claude',
    name: 'Claude (akun Anda)',
    status: () => status,
    init(onChange) {
      notify = onChange
      if (!hasClaudeRuntime()) {
        set({ state: 'unavailable', detail: 'Hanya aktif saat dibuka dari claude.ai (bukan mode pengembangan lokal).' })
        return
      }
      claudeUse<SampleFn>('sample').then((s) => {
        sample = s
        set(s
          ? { state: 'needs-consent', detail: 'Terhubung. Izin pemakaian diminta saat pertama kali dijalankan.' }
          : { state: 'unavailable', detail: 'Kapabilitas Claude tidak diberikan pada tampilan ini.' })
      })
    },
    async run(req: RunRequest): Promise<RunResult> {
      if (!sample) throw new AIError('unavailable', claudeErrorText('unavailable'))
      try {
        const r = await sample(req.prompt, { signal: req.signal, cache: false, onText: ({ text }) => req.onText(text) })
        if (status.state !== 'ready') set({ state: 'ready', detail: 'Terhubung & diizinkan.' })
        return { text: r.text, truncated: !!r.truncated, model: 'Claude · ' + (r.modelTierApplied ?? 'default') }
      } catch (e) {
        const err = e as { code?: string; text?: string }
        const code = err.code ?? 'upstream_error'
        if (code === 'not_granted' || code === 'sampling_disabled' || code === 'capability_disabled' || code === 'not_declared')
          set({ state: 'denied', detail: claudeErrorText(code) })
        throw new AIError(code, claudeErrorText(code), err.text)
      }
    },
  }
}
