import type { ZoneId } from '../../config/layout'
import type { IconName } from './icons'

/** STEP 6: item navigasi sidebar (urutan sesuai brief). */
export type RoomKey = 'overview' | ZoneId
export const ROOM_NAV: { key: RoomKey; label: string; short: string; icon: IconName; color: string }[] = [
  { key: 'overview', label: 'Overview', short: 'Semua', icon: 'overview', color: '#e9edf7' },
  { key: 'workspace', label: 'Workspace', short: 'Kerja', icon: 'workspace', color: '#1f8bff' },
  { key: 'control', label: 'AI Control Room', short: 'Kontrol', icon: 'control', color: '#38e1ff' },
  { key: 'gaming', label: 'Gaming Lounge', short: 'Gaming', icon: 'gaming', color: '#ff3cf0' },
  { key: 'robot', label: 'Robot Characters', short: 'Robot', icon: 'robot', color: '#a43cff' },
  { key: 'relax', label: 'Relaxing Corner', short: 'Santai', icon: 'relax', color: '#7b6cff' },
]

export const roomId = (k: RoomKey) => 'room-' + k

/** Ruangan tempat sebuah objek terpilih berada (untuk breadcrumb & sidebar aktif). */
export function roomOf(selected: string | null): RoomKey | null {
  if (!selected) return null
  if (selected.startsWith('room-')) return selected.slice(5) as RoomKey
  if (selected.startsWith('ws-') || selected.startsWith('chair-ws-')) return 'workspace'
  if (selected === 'control' || selected === 'chair-control') return 'control'
  if (['sofa', 'tv', 'controller-1', 'controller-2', 'lounge-light'].includes(selected)) return 'gaming'
  if (selected.startsWith('robot-')) return 'robot'
  if (['coffee', 'relax-light'].includes(selected) || selected.startsWith('chair-relax-')) return 'relax'
  return null
}
