import type { Project, ResultDoc } from '../types'
import type { ResearchRequest } from '../research/types'
import type { ProductionJob } from '../production/types'
import type { SocialAccount, SocialPost } from '../social/types'

/**
 * Kontrak lapisan penyimpanan (backend). UI & logika hanya mengenal antarmuka ini,
 * sehingga database bisa diganti tanpa mengubah tampilan.
 * - cloud : database artifact Claude (server-side, privat untuk pemilik) – dipakai di claude.ai
 * - http  : backend REST sendiri (server/pm-server.mjs) – untuk hosting di luar claude.ai
 * - local : penyimpanan browser – hanya cadangan mode pengembangan
 */
export interface RepoInfo {
  kind: 'cloud' | 'http' | 'local'
  label: string
  detail: string
}

export interface ProjectRepository extends RepoInfo {
  subscribeProjects(next: (projects: Project[]) => void, error: (msg: string) => void): () => void
  saveProject(p: Project): Promise<void>
  deleteProject(id: string): Promise<void>
  subscribeResults(projectId: string, next: (docs: ResultDoc[]) => void, error: (msg: string) => void): () => void
  saveResult(projectId: string, doc: ResultDoc): Promise<void>
  /** STEP 8: permintaan & hasil riset (research/<id>) */
  subscribeResearch(next: (items: ResearchRequest[]) => void, error: (msg: string) => void): () => void
  saveResearch(r: ResearchRequest): Promise<void>
  deleteResearch(id: string): Promise<void>
  /** STEP 11: pekerjaan produksi audio/video (production/<id>) */
  subscribeProduction(next: (items: ProductionJob[]) => void, error: (msg: string) => void): () => void
  saveProduction(j: ProductionJob): Promise<void>
  deleteProduction(id: string): Promise<void>
  /** STEP 12: rencana posting media sosial (posts/<id>) & akun tujuan (accounts/<platform>, tanpa password/token) */
  subscribePosts(next: (items: SocialPost[]) => void, error: (msg: string) => void): () => void
  savePost(p: SocialPost): Promise<void>
  deletePost(id: string): Promise<void>
  subscribeAccounts(next: (items: SocialAccount[]) => void, error: (msg: string) => void): () => void
  saveAccount(a: SocialAccount): Promise<void>
}

/** batas ukuran dokumen hasil (database artifact: 256 KiB per dokumen) */
export const MAX_RESULT_BYTES = 200_000
export const MAX_TEXT_CHARS = 30_000

/** buang versi tertua bila dokumen hasil terlalu besar (versi terbaru & yang disetujui dipertahankan) */
export function fitResultDoc(doc: ResultDoc, keep: number | null): ResultDoc {
  const versions = doc.versions.map((v) => (v.text.length > MAX_TEXT_CHARS ? { ...v, text: v.text.slice(0, MAX_TEXT_CHARS), truncated: true } : v))
  const size = () => new TextEncoder().encode(JSON.stringify({ ...doc, versions })).length
  while (versions.length > 1 && size() > MAX_RESULT_BYTES) {
    const i = versions.findIndex((v) => v.v !== keep)
    if (i < 0 || i === versions.length - 1) break
    versions.splice(i, 1)
  }
  return { ...doc, versions }
}

export const newId = (prefix = 'p') => prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
