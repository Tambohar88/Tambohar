import type { RobotId } from '../config/robots'
import { deptById } from './departments'
import type { PMState } from './pmStore'
import type { DeptId } from './types'

/**
 * Robot ikut bekerja di kantor 3D: status tiap robot diturunkan dari pekerjaan NYATA di Project Manager.
 * - working : Claude sedang mengerjakan (AI berjalan / Claude sedang merender)
 * - waiting : menunggu (antrean untuk Claude di chat, atau posting menunggu APPROVE)
 */
export type WorkState = 'working' | 'waiting'
export interface RobotWork {
  state: WorkState
  /** teks singkat untuk label 3D */
  text: string
  /** detail (nama proyek / jumlah) */
  detail: string
  count: number
  projectId: string | null
  dept: DeptId
}
export type RobotWorkMap = Partial<Record<RobotId, RobotWork>>

const VERB: Record<DeptId, string> = {
  riset: 'Meriset & menyusun strategi',
  naskah: 'Menulis naskah',
  visual: 'Menyusun storyboard',
  audio: 'Menyiapkan audio',
  editing: 'Menyusun rencana edit',
  publikasi: 'Menyusun paket media sosial',
}

export function robotWork(s: PMState): RobotWorkMap {
  const out: RobotWorkMap = {}
  const add = (dept: DeptId, state: WorkState, text: string, detail: string, projectId: string | null) => {
    const id = deptById(dept).robot
    const cur = out[id]
    if (!cur) out[id] = { state, text, detail, count: 1, projectId, dept }
    else {
      cur.count++
      // yang sedang dikerjakan lebih penting daripada yang menunggu
      if (cur.state === 'waiting' && state === 'working') Object.assign(cur, { state, text, detail, projectId, dept })
    }
  }
  const projName = (id: string) => s.projects.find((p) => p.id === id)?.name ?? 'Proyek'
  for (const key of Object.keys(s.running)) {
    const i = key.lastIndexOf(':')
    const pid = key.slice(0, i)
    const dept = key.slice(i + 1) as DeptId
    add(dept, 'working', (s.running[key].revision ? 'Merevisi · ' : '') + VERB[dept], projName(pid), pid)
  }
  for (const r of s.research) {
    if (r.status === 'running') add('riset', 'working', 'Riset web: ' + r.topic.slice(0, 40), 'Claude sedang mencari sumber', r.projectId ?? null)
    else if (r.status === 'queued') add('riset', 'waiting', 'Menunggu Claude · riset web', r.topic.slice(0, 60), r.projectId ?? null)
  }
  for (const j of s.production) {
    const dept: DeptId = j.kind === 'audio' ? 'audio' : 'editing'
    const what = j.kind === 'audio' ? 'voice over' : 'video'
    if (j.status === 'running') add(dept, 'working', `Merender ${what}`, j.title, j.projectId)
    else if (j.status === 'queued') add(dept, 'waiting', `Menunggu Claude · render ${what}`, j.title, j.projectId)
  }
  const waitPosts = s.posts.filter((x) => x.status === 'pending' || x.status === 'revise')
  for (const x of waitPosts) add('publikasi', 'waiting', 'Menunggu APPROVE Anda', x.projectName, x.projectId)
  return out
}

/** kunci stabil untuk selector (hindari render ulang tiap token) */
export const robotWorkKey = (s: PMState) => JSON.stringify(robotWork(s))
