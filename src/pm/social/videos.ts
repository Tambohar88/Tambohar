import { normalizeProdResult } from '../production/build'
import type { ProductionJob } from '../production/types'
import type { PostMedia } from './types'

export interface VideoOption {
  key: string
  label: string
  media: PostMedia
  ownProject: boolean
}

/** video MP4 hasil render nyata (Pustaka Produksi) yang bisa dipakai untuk posting */
export function videoOptions(jobs: ProductionJob[], projectId: string | null): VideoOption[] {
  const out: VideoOption[] = []
  for (const j of jobs) {
    if (j.kind !== 'video' || j.status !== 'done') continue
    const res = normalizeProdResult(j.result)
    for (const f of res?.files ?? []) {
      if (f.role !== 'video' || f.format !== 'mp4' || !f.aspect) continue
      out.push({
        key: f.assetId,
        label: `${j.title} · ${f.aspect} · ${(f.durationSec ?? res!.durationSec).toFixed(0)} dtk`,
        ownProject: !!projectId && j.projectId === projectId,
        media: { productionId: j.id, assetId: f.assetId, posterId: f.posterId, aspect: f.aspect, durationSec: f.durationSec ?? res!.durationSec, name: f.name, sizeBytes: f.sizeBytes },
      })
    }
  }
  return out.sort((a, b) => Number(b.ownProject) - Number(a.ownProject))
}

/** pilihan awal: video proyek ini dengan rasio yang cocok untuk platform */
export const bestVideo = (opts: VideoOption[], aspect: '9:16' | '16:9') =>
  opts.find((o) => o.ownProject && o.media.aspect === aspect) ?? opts.find((o) => o.ownProject) ?? null
