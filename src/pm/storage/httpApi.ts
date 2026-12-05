import type { Project, ResultDoc } from '../types'
import type { ProjectRepository } from './types'

/**
 * Backend REST sendiri (lihat server/pm-server.mjs). Aktif bila VITE_PM_API_URL diisi saat build/dev.
 * Endpoint:
 *   GET    /api/projects                     → Project[]
 *   PUT    /api/projects/:id                 ← Project
 *   DELETE /api/projects/:id
 *   GET    /api/projects/:id/results         → ResultDoc[]
 *   PUT    /api/projects/:id/results/:dept   ← ResultDoc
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
    async saveResult(projectId, doc) {
      await req('PUT', `/projects/${encodeURIComponent(projectId)}/results/${doc.dept}`, doc)
      emit()
    },
  }
}
