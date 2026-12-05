import type { ContentTypeId, DeptId, PlatformId, Project, ProjectStatus, Task, TaskStatus } from './types'

export const CONTENT_TYPES: { id: ContentTypeId; label: string; media: 'video' | 'audio' | 'image' | 'text'; duration: number | null }[] = [
  { id: 'short-video', label: 'Video Pendek', media: 'video', duration: 60 },
  { id: 'long-video', label: 'Video Panjang', media: 'video', duration: 600 },
  { id: 'ad', label: 'Iklan / Promo', media: 'video', duration: 30 },
  { id: 'podcast', label: 'Podcast / Audio', media: 'audio', duration: 1200 },
  { id: 'carousel', label: 'Carousel / Post Gambar', media: 'image', duration: null },
  { id: 'article', label: 'Artikel / Blog', media: 'text', duration: null },
]

export const PLATFORMS: { id: PlatformId; label: string; spec: string }[] = [
  { id: 'youtube', label: 'YouTube', spec: '16:9 · 1920×1080' },
  { id: 'yt-shorts', label: 'YouTube Shorts', spec: '9:16 · 1080×1920' },
  { id: 'tiktok', label: 'TikTok', spec: '9:16 · 1080×1920' },
  { id: 'ig-reels', label: 'Instagram Reels', spec: '9:16 · 1080×1920' },
  { id: 'ig-feed', label: 'Instagram Feed', spec: '4:5 · 1080×1350' },
  { id: 'facebook', label: 'Facebook', spec: '1:1 / 16:9' },
  { id: 'x', label: 'X (Twitter)', spec: '16:9 · 1280×720' },
  { id: 'linkedin', label: 'LinkedIn', spec: '1:1 / 16:9' },
  { id: 'spotify', label: 'Spotify / Podcast', spec: 'Audio MP3' },
  { id: 'website', label: 'Website / Blog', spec: 'Teks + gambar' },
]

export const DURATION_PRESETS = [15, 30, 60, 90, 180, 300, 600, 1200]

/** departemen yang disarankan per jenis media (bisa diubah pengguna) */
export const DEFAULT_DEPTS: Record<'video' | 'audio' | 'image' | 'text', DeptId[]> = {
  video: ['riset', 'naskah', 'visual', 'audio', 'editing', 'publikasi'],
  audio: ['riset', 'naskah', 'audio', 'editing', 'publikasi'],
  image: ['riset', 'naskah', 'visual', 'publikasi'],
  text: ['riset', 'naskah', 'visual', 'publikasi'],
}

export const STATUS_META: Record<ProjectStatus, { label: string; color: string }> = {
  pending: { label: 'Pending', color: '#9aa3bd' },
  in_progress: { label: 'In Progress', color: '#1f8bff' },
  review: { label: 'Review', color: '#ffb03c' },
  approved: { label: 'Approved', color: '#a43cff' },
  completed: { label: 'Completed', color: '#3cf08a' },
}
export const STATUS_ORDER: ProjectStatus[] = ['pending', 'in_progress', 'review', 'approved', 'completed']

export const TASK_META: Record<TaskStatus, { label: string; color: string }> = {
  pending: STATUS_META.pending,
  in_progress: STATUS_META.in_progress,
  review: STATUS_META.review,
  approved: STATUS_META.approved,
}

export const contentType = (id: ContentTypeId) => CONTENT_TYPES.find((c) => c.id === id) ?? CONTENT_TYPES[0]
export const platformLabel = (id: PlatformId) => PLATFORMS.find((p) => p.id === id)?.label ?? id

export function formatDuration(sec: number | null): string {
  if (sec == null) return '—'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m === 0) return s + ' dtk'
  return s ? `${m} mnt ${s} dtk` : `${m} mnt`
}

/** status proyek diturunkan dari status tugas (Completed ditetapkan pengguna) */
export function deriveStatus(p: Pick<Project, 'tasks' | 'completedAt'>): ProjectStatus {
  if (p.completedAt) return 'completed'
  const t = p.tasks
  if (t.some((x) => x.status === 'in_progress')) return 'in_progress'
  if (t.some((x) => x.status === 'review')) return 'review'
  if (t.length > 0 && t.every((x) => x.status === 'approved')) return 'approved'
  if (t.some((x) => x.status === 'approved')) return 'in_progress'
  return 'pending'
}

const W: Record<TaskStatus, number> = { pending: 0, in_progress: 0.25, review: 0.65, approved: 1 }
export function progressOf(p: Pick<Project, 'tasks' | 'completedAt'>): number {
  if (p.completedAt) return 100
  if (!p.tasks.length) return 0
  return Math.round((p.tasks.reduce((a, t: Task) => a + W[t.status], 0) / p.tasks.length) * 100)
}

export function timeAgo(ts: number, now = Date.now()): string {
  const d = Math.max(0, now - ts) / 1000
  if (d < 60) return 'baru saja'
  if (d < 3600) return Math.floor(d / 60) + ' mnt lalu'
  if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'
  if (d < 86400 * 7) return Math.floor(d / 86400) + ' hari lalu'
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
