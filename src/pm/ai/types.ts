/**
 * Kontrak penyedia AI teks. Setiap departemen memanggil AI melalui antarmuka ini,
 * sehingga penyedia lain (API lain lewat server perantara) bisa dipasang tanpa mengubah UI.
 */
export type ProviderState =
  | 'checking' // sedang memeriksa
  | 'ready' // siap dipakai
  | 'needs-consent' // siap, izin akan diminta saat pertama dipakai
  | 'denied' // izin ditolak / dinonaktifkan untuk sesi ini
  | 'unavailable' // tidak tersedia di lingkungan ini
  | 'not-configured' // antarmuka ada, API belum dikonfigurasi

export interface ProviderStatus {
  state: ProviderState
  detail: string
}

export interface RunRequest {
  prompt: string
  signal: AbortSignal
  onText: (text: string) => void
}

export interface RunResult {
  text: string
  truncated: boolean
  model: string
}

export class AIError extends Error {
  code: string
  partial?: string
  constructor(code: string, message: string, partial?: string) {
    super(message)
    this.code = code
    this.partial = partial
  }
}

export interface TextAIProvider {
  id: string
  name: string
  status(): ProviderStatus
  /** dipanggil sekali saat aplikasi dimuat */
  init(onChange: () => void): void
  run(req: RunRequest): Promise<RunResult>
}
