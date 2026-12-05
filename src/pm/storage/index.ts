import { claudeUse, hasClaudeRuntime } from '../ai/runtime'
import { createArtifactRepository, type ArtifactDB } from './artifactDb'
import { createHttpRepository } from './httpApi'
import { createLocalRepository } from './localStore'
import type { ProjectRepository } from './types'

/**
 * Memilih backend penyimpanan:
 * 1. dibuka dari claude.ai → database cloud artifact Claude
 * 2. VITE_PM_API_URL diisi → backend REST sendiri
 * 3. selain itu → penyimpanan browser (mode pengembangan)
 */
export async function connectRepository(): Promise<{ repo: ProjectRepository; warning?: string }> {
  if (hasClaudeRuntime()) {
    const db = await claudeUse<ArtifactDB>('db')
    if (db) return { repo: createArtifactRepository(db) }
    return { repo: createLocalRepository(), warning: 'Database cloud tidak tersedia (belum login / tidak diizinkan). Data sementara disimpan di browser ini.' }
  }
  const api = import.meta.env.VITE_PM_API_URL as string | undefined
  if (api) return { repo: createHttpRepository(api) }
  return { repo: createLocalRepository() }
}
