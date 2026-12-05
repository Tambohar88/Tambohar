import type { Project, ResultDoc } from '../types'
import type { ProjectRepository } from './types'
import type { ResearchRequest } from '../research/types'
import type { ProductionJob } from '../production/types'
import type { SocialAccount, SocialPost } from '../social/types'

/* Bentuk minimal API `db` runtime artifact Claude yang dipakai di sini. */
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
interface QSnap { docs: Snap[]; metadata: { fromCache: boolean } }
interface DocRef { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
interface ColRef { doc(id: string): DocRef; onSnapshot(n: (s: QSnap) => void, e: (err: { code: string }) => void): () => void; get(): Promise<QSnap> }
export interface ArtifactDB { collection(path: string): ColRef }

const errText = (code: string) =>
  code === 'quota_exceeded' ? 'Kapasitas database penuh. Hapus proyek lama.'
  : code === 'revoked' ? 'Akses database dicabut untuk tampilan ini.'
  : code === 'resource_exhausted' ? 'Terlalu banyak permintaan ke database. Tunggu sebentar.'
  : code === 'invalid_argument' ? 'Data ditolak database (mungkin tidak punya izin menulis).'
  : 'Database tidak dapat dihubungi.'

/**
 * Backend cloud: database artifact Claude (tersimpan di server Claude, bertahan walau halaman ditutup).
 * Aturan akses dideklarasikan pada artifact: hanya pemilik (dan editor yang diundang) yang bisa membaca/menulis.
 * Struktur: projects/<id> · projects/<id>/results/<departemen> · research/<id> (STEP 8) · production/<id> (STEP 11) · posts/<id> & accounts/<platform> (STEP 12)
 */
export function createArtifactRepository(db: ArtifactDB): ProjectRepository {
  // satu penulisan pada satu waktu per dokumen (aturan runtime db)
  const queues = new Map<string, Promise<unknown>>()
  const serial = (key: string, fn: () => Promise<void>) => {
    const prev = queues.get(key) ?? Promise.resolve()
    const next = prev.catch(() => {}).then(fn)
    queues.set(key, next)
    return next.catch((e: { code?: string }) => {
      throw new Error(errText(e?.code ?? 'unavailable'))
    })
  }
  const plain = <T,>(o: T) => JSON.parse(JSON.stringify(o)) as Record<string, unknown>

  return {
    kind: 'cloud',
    label: 'Database Cloud (Claude)',
    detail: 'Tersimpan di server Claude · privat untuk akun Anda',
    subscribeProjects(next, error) {
      return db.collection('projects').onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as Project).filter((p) => p && p.schema === 1)),
        (e) => error(errText(e.code)),
      )
    },
    saveProject(p) {
      return serial('projects/' + p.id, () => db.collection('projects').doc(p.id).set(plain(p)))
    },
    async deleteProject(id) {
      const res = db.collection(`projects/${id}/results`)
      const snap = await res.get().catch(() => null)
      for (const d of snap?.docs ?? []) await serial(`projects/${id}/results/${d.id}`, () => res.doc(d.id).delete())
      await serial('projects/' + id, () => db.collection('projects').doc(id).delete())
    },
    subscribeResults(projectId, next, error) {
      return db.collection(`projects/${projectId}/results`).onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as ResultDoc)),
        (e) => error(errText(e.code)),
      )
    },
    subscribeResearch(next, error) {
      return db.collection('research').onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as ResearchRequest).filter((r) => r && r.schema === 1)),
        (e) => error(errText(e.code)),
      )
    },
    saveResearch(r) {
      return serial('research/' + r.id, () => db.collection('research').doc(r.id).set(plain(r)))
    },
    deleteResearch(id) {
      return serial('research/' + id, () => db.collection('research').doc(id).delete())
    },
    subscribeProduction(next, error) {
      return db.collection('production').onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as ProductionJob).filter((j) => j && j.schema === 1)),
        (e) => error(errText(e.code)),
      )
    },
    saveProduction(j) {
      return serial('production/' + j.id, () => db.collection('production').doc(j.id).set(plain(j)))
    },
    deleteProduction(id) {
      return serial('production/' + id, () => db.collection('production').doc(id).delete())
    },
    subscribePosts(next, error) {
      return db.collection('posts').onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as SocialPost).filter((x) => x && x.schema === 1)),
        (e) => error(errText(e.code)),
      )
    },
    savePost(x) {
      return serial('posts/' + x.id, () => db.collection('posts').doc(x.id).set(plain(x)))
    },
    deletePost(id) {
      return serial('posts/' + id, () => db.collection('posts').doc(id).delete())
    },
    subscribeAccounts(next, error) {
      return db.collection('accounts').onSnapshot(
        (s) => next(s.docs.filter((d) => d.exists).map((d) => d.data() as unknown as SocialAccount).filter((x) => x && x.schema === 1)),
        (e) => error(errText(e.code)),
      )
    },
    saveAccount(a) {
      return serial('accounts/' + a.id, () => db.collection('accounts').doc(a.id).set(plain(a)))
    },
    saveResult(projectId, doc) {
      return serial(`projects/${projectId}/results/${doc.dept}`, () => db.collection(`projects/${projectId}/results`).doc(doc.dept).set(plain(doc)))
    },
  }
}
