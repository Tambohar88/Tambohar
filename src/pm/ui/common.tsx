import { useSyncExternalStore } from 'react'
import { STATUS_META, TASK_META } from '../catalog'
import { onProvidersChange, providerVersion, textProvider } from '../ai/registry'
import type { ProviderState, ProviderStatus } from '../ai/types'
import type { ProjectStatus, TaskStatus } from '../types'

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const m = STATUS_META[status]
  return (
    <span className="pm-badge" style={{ ['--c' as string]: m.color }} data-status={status}>
      {m.label}
    </span>
  )
}

export function TaskBadge({ status }: { status: TaskStatus }) {
  const m = TASK_META[status]
  return (
    <span className="pm-badge" style={{ ['--c' as string]: m.color }} data-status={status}>
      {m.label}
    </span>
  )
}

export function Progress({ value, color }: { value: number; color?: string }) {
  return (
    <div className="pm-progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: value + '%', ...(color ? { background: color } : {}) }} />
    </div>
  )
}

const STATE_META: Record<ProviderState, { label: string; tone: 'ok' | 'warn' | 'off' }> = {
  checking: { label: 'Memeriksa…', tone: 'warn' },
  ready: { label: 'Terhubung', tone: 'ok' },
  'needs-consent': { label: 'Terhubung', tone: 'ok' },
  denied: { label: 'Izin ditolak', tone: 'off' },
  unavailable: { label: 'Tidak tersedia', tone: 'off' },
  'not-configured': { label: 'Belum terhubung', tone: 'off' },
}

export function ProviderPill({ status, prefix }: { status: ProviderStatus; prefix?: string }) {
  const m = STATE_META[status.state]
  return (
    <span className={'pm-pill ' + m.tone} title={status.detail} data-state={status.state}>
      <span className="dot" />
      {prefix ? prefix + ' · ' : ''}
      {m.label}
    </span>
  )
}

/** status penyedia AI teks (Claude), reaktif */
export function useAIStatus(): ProviderStatus {
  useSyncExternalStore(onProvidersChange, providerVersion, providerVersion)
  return textProvider()?.status() ?? { state: 'not-configured', detail: 'Belum ada penyedia AI.' }
}

export const aiUsable = (s: ProviderStatus) => s.state === 'ready' || s.state === 'needs-consent'
