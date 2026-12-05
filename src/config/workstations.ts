/**
 * STEP 2 – data & penempatan furnitur Computer Workspace dan Main AI Control Desk.
 * Semua posisi berada di dalam batas zona dari layout.ts (tabrakan antar-objek dicek otomatis saat pengujian).
 */
import { ZONES } from './layout'

export type FeedId = 'code' | 'graph' | 'neural' | 'terminal' | 'render' | 'chat' | 'sysmap' | 'metrics' | 'core' | 'game'

export interface WorkstationDef {
  id: string
  name: string
  role: string
  task: string
  /** pusat meja (lantai) */
  position: [number, number, number]
  /** 0 = pengguna menghadap -Z, PI = pengguna menghadap +Z */
  rotationY: number
  accent: 'blue' | 'purple'
  feeds: [FeedId, FeedId]
  specs: { cpu: string; gpu: string; ram: string; storage: string }
}

/** Ukuran furnitur workstation (meter). */
export const DESK = { width: 1.6, depth: 0.7, height: 0.76, chairOffset: 0.68 } as const

const WS_ZONE = ZONES.find((z) => z.id === 'workspace')!
const CTRL_ZONE = ZONES.find((z) => z.id === 'control')!

/**
 * Pulau meja "back-to-back": baris utara (pengguna menghadap +Z) & baris selatan (menghadap -Z),
 * monitor saling membelakangi dengan partisi kaca di tengah. Jalan 0,75 m di belakang kursi.
 */
const ISLAND_Z = (WS_ZONE.z[0] + WS_ZONE.z[1]) / 2 // -3.5
const COLS = [-7.95, -6.0, -4.05]
const ROW_A_Z = ISLAND_Z - DESK.depth / 2 - 0.05 // -3.9
const ROW_B_Z = ISLAND_Z + DESK.depth / 2 + 0.05 // -3.1

export const WORKSTATIONS: WorkstationDef[] = [
  {
    id: 'ws-1',
    name: 'WS-01 · Neural Lab',
    role: 'AI Engineer',
    task: 'Melatih model bahasa NEO-LM',
    position: [COLS[0], 0, ROW_A_Z],
    rotationY: Math.PI,
    accent: 'blue',
    feeds: ['code', 'neural'],
    specs: { cpu: 'Ryzen 9 9950X', gpu: 'RTX 5090 32 GB', ram: '128 GB DDR5', storage: '8 TB NVMe' },
  },
  {
    id: 'ws-2',
    name: 'WS-02 · Vision',
    role: 'Computer Vision',
    task: 'Deteksi objek untuk robot',
    position: [COLS[1], 0, ROW_A_Z],
    rotationY: Math.PI,
    accent: 'purple',
    feeds: ['render', 'graph'],
    specs: { cpu: 'Core Ultra 9 285K', gpu: 'RTX 5090 32 GB', ram: '96 GB DDR5', storage: '4 TB NVMe' },
  },
  {
    id: 'ws-3',
    name: 'WS-03 · Data Core',
    role: 'Data Scientist',
    task: 'Analisis dataset & dasbor',
    position: [COLS[2], 0, ROW_A_Z],
    rotationY: Math.PI,
    accent: 'blue',
    feeds: ['graph', 'terminal'],
    specs: { cpu: 'Ryzen 9 9950X3D', gpu: 'RTX 5080 16 GB', ram: '128 GB DDR5', storage: '8 TB NVMe' },
  },
  {
    id: 'ws-4',
    name: 'WS-04 · Agent Ops',
    role: 'Prompt & Agent Engineer',
    task: 'Orkestrasi agen AI',
    position: [COLS[0], 0, ROW_B_Z],
    rotationY: 0,
    accent: 'purple',
    feeds: ['chat', 'code'],
    specs: { cpu: 'Core Ultra 9 285K', gpu: 'RTX 5080 16 GB', ram: '64 GB DDR5', storage: '4 TB NVMe' },
  },
  {
    id: 'ws-5',
    name: 'WS-05 · Render',
    role: '3D & Motion Artist',
    task: 'Render aset 3D studio',
    position: [COLS[1], 0, ROW_B_Z],
    rotationY: 0,
    accent: 'blue',
    feeds: ['render', 'neural'],
    specs: { cpu: 'Threadripper 7980X', gpu: '2× RTX 5090', ram: '256 GB DDR5', storage: '16 TB NVMe' },
  },
  {
    id: 'ws-6',
    name: 'WS-06 · Security',
    role: 'Cyber Security',
    task: 'Pemantauan jaringan',
    position: [COLS[2], 0, ROW_B_Z],
    rotationY: 0,
    accent: 'purple',
    feeds: ['terminal', 'graph'],
    specs: { cpu: 'Ryzen 9 9950X', gpu: 'RTX 5070 Ti 16 GB', ram: '64 GB DDR5', storage: '4 TB NVMe' },
  },
]

/**
 * Main AI Control Desk: meja melengkung menghadap jendela panorama.
 * `center` = titik pusat lengkung = posisi kursi eksekutif.
 */
export const CONTROL_DESK = {
  center: [(CTRL_ZONE.x[0] + CTRL_ZONE.x[1]) / 2, 0, -2.5] as [number, number, number],
  innerRadius: 0.85,
  outerRadius: 1.55,
  /** sudut busur (derajat) diukur dari +X dalam bidang lantai, 90° = arah jendela (-Z) */
  arcStart: 35,
  arcEnd: 145,
  height: 0.76,
  monitorAngles: [134, 90, 46],
  monitorRadius: 1.42,
  monitorSize: [0.95, 0.56] as [number, number],
  hologram: [0, 0, -5.0] as [number, number, number],
} as const

export const ALL_SCREENS = [...WORKSTATIONS.map((w) => w.id), 'control']
