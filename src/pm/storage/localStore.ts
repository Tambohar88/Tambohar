import type { Project, ResultDoc } from '../types'
import type { ProjectRepository } from './types'
import type { ResearchRequest } from '../research/types'
import type { ProductionJob } from '../production/types'
import type { SocialAccount, SocialPost } from '../social/types'

/**
 * Cadangan untuk mode pengembangan lokal (`npm run dev` tanpa backend): localStorage browser.
 * Ditandai jelas di UI karena data hanya ada di browser ini.
 */
export function createLocalRepository(prefix = 'neo-pm'): ProjectRepository {
  const PK = prefix + ':projects'
  const RK = (id: string) => `${prefix}:results:${id}`
  const QK = prefix + ':research'
  const XK = prefix + ':production'
  const SK = prefix + ':posts'
  const AK = prefix + ':accounts'
  const read = <T,>(k: string, d: T): T => {
    try {
      const s = localStorage.getItem(k)
      return s ? (JSON.parse(s) as T) : d
    } catch {
      return d
    }
  }
  const write = (k: string, v: unknown) => {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      throw new Error('Penyimpanan browser penuh.')
    }
  }
  const subs = new Set<() => void>()
  const emit = () => subs.forEach((f) => f())
  window.addEventListener('storage', (e) => e.key?.startsWith(prefix) && emit())

  return {
    kind: 'local',
    label: 'Penyimpanan Browser (lokal)',
    detail: 'Mode pengembangan · data hanya ada di browser ini',
    subscribeProjects(next) {
      const f = () => next(Object.values(read<Record<string, Project>>(PK, {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    async saveProject(p) {
      const all = read<Record<string, Project>>(PK, {})
      all[p.id] = p
      write(PK, all)
      emit()
    },
    async deleteProject(id) {
      const all = read<Record<string, Project>>(PK, {})
      delete all[id]
      write(PK, all)
      localStorage.removeItem(RK(id))
      emit()
    },
    subscribeResults(projectId, next) {
      const f = () => next(Object.values(read<Record<string, ResultDoc>>(RK(projectId), {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    subscribeResearch(next) {
      const f = () => next(Object.values(read<Record<string, ResearchRequest>>(QK, {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    async saveResearch(r) {
      const all = read<Record<string, ResearchRequest>>(QK, {})
      all[r.id] = r
      write(QK, all)
      emit()
    },
    async deleteResearch(id) {
      const all = read<Record<string, ResearchRequest>>(QK, {})
      delete all[id]
      write(QK, all)
      emit()
    },
    subscribeProduction(next) {
      const f = () => next(Object.values(read<Record<string, ProductionJob>>(XK, {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    async saveProduction(j) {
      const all = read<Record<string, ProductionJob>>(XK, {})
      all[j.id] = j
      write(XK, all)
      emit()
    },
    async deleteProduction(id) {
      const all = read<Record<string, ProductionJob>>(XK, {})
      delete all[id]
      write(XK, all)
      emit()
    },
    subscribePosts(next) {
      const f = () => next(Object.values(read<Record<string, SocialPost>>(SK, {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    async savePost(x) {
      const all = read<Record<string, SocialPost>>(SK, {})
      all[x.id] = x
      write(SK, all)
      emit()
    },
    async deletePost(id) {
      const all = read<Record<string, SocialPost>>(SK, {})
      delete all[id]
      write(SK, all)
      emit()
    },
    subscribeAccounts(next) {
      const f = () => next(Object.values(read<Record<string, SocialAccount>>(AK, {})))
      subs.add(f)
      queueMicrotask(f)
      return () => void subs.delete(f)
    },
    async saveAccount(a) {
      const all = read<Record<string, SocialAccount>>(AK, {})
      all[a.id] = a
      write(AK, all)
      emit()
    },
    async saveResult(projectId, doc) {
      const all = read<Record<string, ResultDoc>>(RK(projectId), {})
      all[doc.dept] = doc
      write(RK(projectId), all)
      emit()
    },
  }
}
