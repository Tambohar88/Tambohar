import { createClaudeProvider } from './claudeProvider'
import type { TextAIProvider } from './types'

/**
 * Registri penyedia AI teks. Saat ini satu penyedia nyata: Claude (akun pengguna).
 * Penyedia lain dapat didaftarkan dengan `registerTextProvider` lalu dipilih per departemen.
 */
const providers = new Map<string, TextAIProvider>()
const listeners = new Set<() => void>()
let version = 0
const changed = () => {
  version++
  listeners.forEach((l) => l())
}

export function registerTextProvider(p: TextAIProvider) {
  providers.set(p.id, p)
  p.init(changed)
  changed()
}

export const textProvider = (id = 'claude') => providers.get(id) ?? null
export const providerVersion = () => version
export function onProvidersChange(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

registerTextProvider(createClaudeProvider())
