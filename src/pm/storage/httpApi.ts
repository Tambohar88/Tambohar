import type { Project, ResultDoc } from '../types'
import type { ProjectRepository } from './types'
import type { ResearchRequest } from '../research/types'
import type { ProductionJob } from '../production/types'
import type { SocialAccount, SocialPost } from '../social/types'

/**
 * Backend REST sendiri (lihat server/pm-server.mjs). Aktif bila VITE_PM_API_URL diisi saat build/dev.
 * Endpoint:
 *   GET    /api/projects                     → Project[]
 *   PUT    /api/projects/:id                 ← Project
 *   DELETE /api/projects/:id
 *   GET    /api/projects/:id/results         → ResultDoc[]
 *   PUT    /api/projects/:id/results/:dept   ← ResultDoc
 *   GET    /api/research                     → ResearchRequest[]   (STEP 8)
 *   PUT    /api/research/:id                 ← ResearchRequest
 *   DELETE /api/research/:id
 *   GET    /api/production                   → ProductionJob[]     (STEP 11)
 *   PUT    /api/production/:id               ← ProductionJob
 *   DELETE /api/production/:id
 *   GET    /api/posts                        → SocialPost[]        (STEP 12)
 *   PUT    /api/posts/:id                    ← SocialPost
 *   DELETE /api/posts/:id
 *   GET    /api/accounts                     → SocialAccount[]     (tanpa password/token)
 *   PUT    /api/accounts/:platform           ← SocialAccount
 * Pembaruan dibaca ulang berkala (polling 10 dtk) + segera setelah setiap penulisan.
 */
export function createHttpRepository(base: string): ProjectRepository {
  const url = (p: string) => base.replace(/\/$/, '') + '/api' + p
  const subs = new Set<() => void>()
  const emit = () => subs.forEach((f) => f())
  const req = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(url(path), { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
    if (!r.ok) throw new Error(`Backend menolak permintaan (${r.status}).`)
    return r.status === 204 ? null : r.json()
  }
  const poll = (load: () => Promise<void>) => {
    load()
    subs.add(load)
    const t = window.setInterval(load, 10_000)
    return () => {
      subs.delete(load)
      window.clearInterval(t)
    }
  }
  return {
    kind: 'http',
    label: 'Backend Server (REST)',
    detail: base,
    subscribeProjects(next, error) {
      return poll(() => req('GET', '/projects').then((d) => next(d as Project[]), () => error('Backend tidak dapat dihubungi.')))
    },
    async saveProject(p) {
      await req('PUT', '/projects/' + encodeURIComponent(p.id), p)
      emit()
    },
    async deleteProject(id) {
      await req('DELETE', '/projects/' + encodeURIComponent(id))
      emit()
    },
    subscribeResults(projectId, next, error) {
      return poll(() => req('GET', `/projects/${encodeURIComponent(projectId)}/results`).then((d) => next(d as ResultDoc[]), () => error('Backend tidak dapat dihubungi.')))
    },
    subscribeResearch(next, error) {
      return poll(() => req('GET', '/research').then((d) => next(d as ResearchRequest[]), () => error('Backend tidak dapat dihubungi.')))
    },
    async saveResearch(r) {
      await req('PUT', '/research/' + encodeURIComponent(r.id), r)
      emit()
    },
    subscribeProduction(next, error) {
      return poll(() => req('GET', '/production').then((d) => next(d as ProductionJob[]), () => error('Backend tidak dapat dihubungi.')))
    },
    async saveProduction(j) {
      await req('PUT', '/production/' + encodeURIComponent(j.id), j)
    },
    async deleteProduction(id) {
      await req('DELETE', '/production/' + encodeURIComponent(id))
    },
    subscribePosts(next, error) {
      return poll(() => req('GET', '/posts').then((d) => next(d as SocialPost[]), () => error('Backend tidak dapat dihubungi.')))
    },
    async savePost(x) {
      await req('PUT', '/posts/' + encodeURIComponent(x.id), x)
      emit()
    },
    async deletePost(id) {
      await req('DELETE', '/posts/' + encodeURIComponent(id))
      emit()
    },
    subscribeAccounts(next, error) {
      return poll(() => req('GET', '/accounts').then((d) => next(d as SocialAccount[]), () => error('Backend tidak dapat dihubungi.')))
    },
    async saveAccount(a) {
      await req('PUT', '/accounts/' + encodeURIComponent(a.id), a)
      emit()
    },
    async deleteResearch(id) {
      await req('DELETE', '/research/' + encodeURIComponent(id))
      emit()
    },
    async saveResult(projectId, doc) {
      await req('PUT', `/projects/${encodeURIComponent(projectId)}/results/${doc.dept}`, doc)
      emit()
    },
  }
}
