/**
 * NEO AI STUDIO – sumber tunggal semua ukuran bangunan & zona.
 * Satuan: meter. Sumbu: X = lebar (kiri→kanan), Z = kedalaman (belakang→depan), Y = tinggi.
 * Titik (0,0,0) = tengah lantai. Tahap berikutnya (furnitur, karakter, dll.)
 * WAJIB membaca angka dari file ini agar struktur tidak rusak.
 */

export const BUILDING = {
  width: 18, // sumbu X
  depth: 12, // sumbu Z
  height: 4, // sumbu Y
  wallThickness: 0.2,
  floorThickness: 0.2,
} as const

export const HALF_W = BUILDING.width / 2 // 9
export const HALF_D = BUILDING.depth / 2 // 6

export const COLORS = {
  black: '#07080f',
  panel: '#11131f',
  panelLight: '#1b1f33',
  white: '#e9edf7',
  trim: '#cfd6ea',
  electricBlue: '#1f8bff',
  cyan: '#38e1ff',
  neonPurple: '#a43cff',
  magenta: '#ff3cf0',
  glass: '#7fc8ff',
} as const

export type ZoneId = 'workspace' | 'control' | 'gaming' | 'robot' | 'relax'

export interface Zone {
  id: ZoneId
  name: string
  /** batas persegi panjang di lantai: [xMin, xMax] dan [zMin, zMax] */
  x: [number, number]
  z: [number, number]
  color: string
  description: string
}

/**
 * DENAH (tampak atas, belakang = jendela panorama, depan = pintu otomatis)
 *
 *  z=-6 ┌────────────┬────────────┬────────────┐
 *       │ COMPUTER   │ MAIN AI    │ AI ROBOT   │
 *       │ WORKSPACE  │ CONTROL    │ AREA       │
 *  z=-1 ├────────────┴────────────┴────────────┤  ← koridor utama 2,5 m
 *  z=1.5├──────────────────┬─────┬─────────────┤
 *       │  GAMING LOUNGE   │LOBBY│  RELAXING   │  ← lobby/jalur masuk 3 m
 *  z=6  └──────────────────┴─PINTU┴────────────┘
 *     x=-9       x=-3   x=-1.5  x=1.5  x=3      x=9
 */
export const ZONES: Zone[] = [
  {
    id: 'workspace',
    name: 'Computer Workspace',
    x: [-9, -3],
    z: [-6, -1],
    color: COLORS.electricBlue,
    description: '6 × 5 m · 30 m² · area kerja komputer',
  },
  {
    id: 'control',
    name: 'Main AI Control Desk',
    x: [-3, 3],
    z: [-6, -1],
    color: COLORS.cyan,
    description: '6 × 5 m · 30 m² · pusat kendali AI, menghadap jendela panorama',
  },
  {
    id: 'robot',
    name: 'AI Robot Area',
    x: [3, 9],
    z: [-6, -1],
    color: COLORS.neonPurple,
    description: '6 × 5 m · 30 m² · area robot & stasiun pengisian',
  },
  {
    id: 'gaming',
    name: 'Gaming Lounge',
    x: [-9, -1.5],
    z: [1.5, 6],
    color: COLORS.magenta,
    description: '7,5 × 4,5 m · 33,75 m² · lounge gaming',
  },
  {
    id: 'relax',
    name: 'Relaxing Corner',
    x: [1.5, 9],
    z: [1.5, 6],
    color: '#7b6cff',
    description: '7,5 × 4,5 m · 33,75 m² · sudut santai',
  },
]

/** Jalur berjalan (tidak boleh diisi furnitur pada tahap berikutnya). */
export const WALKWAYS = [
  { id: 'corridor', name: 'Koridor Utama', x: [-9, 9] as [number, number], z: [-1, 1.5] as [number, number] },
  { id: 'lobby', name: 'Lobby / Jalur Masuk', x: [-1.5, 1.5] as [number, number], z: [1.5, 6] as [number, number] },
]

/** Pintu otomatis di dinding depan (z = +6). */
export const DOOR = { center: 0, width: 2, height: 2.8 } as const

export interface Opening {
  /** posisi sepanjang dinding (lokal, dari -L/2 sampai L/2) */
  start: number
  end: number
  bottom: number
  top: number
  kind: 'window' | 'door'
}

export interface WallDef {
  id: 'back' | 'front' | 'left' | 'right'
  length: number
  /** posisi tengah dinding */
  position: [number, number, number]
  /** rotasi Y; sumbu lokal X dinding mengikuti panjang dinding */
  rotationY: number
  /** normal ke arah luar bangunan (untuk mode "dollhouse") */
  outward: [number, number, number]
  openings: Opening[]
}

export const WALLS: WallDef[] = [
  {
    id: 'back',
    length: BUILDING.width,
    position: [0, 0, -HALF_D],
    rotationY: 0,
    outward: [0, 0, -1],
    openings: [
      { start: -8.2, end: -3.3, bottom: 0.5, top: 3.5, kind: 'window' },
      { start: -2.8, end: 2.8, bottom: 0.25, top: 3.7, kind: 'window' }, // panorama di belakang Control Desk
      { start: 3.3, end: 8.2, bottom: 0.5, top: 3.5, kind: 'window' },
    ],
  },
  {
    id: 'front',
    length: BUILDING.width,
    position: [0, 0, HALF_D],
    rotationY: Math.PI,
    outward: [0, 0, 1],
    openings: [
      // rotasi PI membalik arah lokal X, jadi angka dicerminkan
      { start: -8, end: -3, bottom: 0.9, top: 3.3, kind: 'window' },
      { start: -DOOR.width / 2, end: DOOR.width / 2, bottom: 0, top: DOOR.height, kind: 'door' },
      { start: 3, end: 8, bottom: 0.9, top: 3.3, kind: 'window' },
    ],
  },
  {
    id: 'left',
    length: BUILDING.depth,
    position: [-HALF_W, 0, 0],
    rotationY: Math.PI / 2,
    outward: [-1, 0, 0],
    openings: [
      { start: -5, end: -1.6, bottom: 0.7, top: 3.4, kind: 'window' },
      { start: 1.6, end: 5, bottom: 0.7, top: 3.4, kind: 'window' },
    ],
  },
  {
    id: 'right',
    length: BUILDING.depth,
    position: [HALF_W, 0, 0],
    rotationY: -Math.PI / 2,
    outward: [1, 0, 0],
    openings: [
      { start: -5, end: -1.6, bottom: 0.7, top: 3.4, kind: 'window' },
      { start: 1.6, end: 5, bottom: 0.7, top: 3.4, kind: 'window' },
    ],
  },
]

/** Partisi kaca antar zona (dengan celah agar semua zona tetap terhubung). */
export const PARTITIONS: { from: [number, number]; to: [number, number]; height: number }[] = [
  // Workspace | Control Desk
  { from: [-3, -5.9], to: [-3, -1.9], height: 2.6 },
  // Control Desk | Robot Area
  { from: [3, -5.9], to: [3, -1.9], height: 2.6 },
  // Gaming Lounge | Lobby (pagar kaca rendah)
  { from: [-1.5, 2.4], to: [-1.5, 5.0], height: 1.1 },
  // Lobby | Relaxing Corner (pagar kaca rendah)
  { from: [1.5, 2.4], to: [1.5, 5.0], height: 1.1 },
]

export const CAMERA_DEFAULT = {
  position: [70, 64, 70] as [number, number, number],
  target: [0, 0.8, 0] as [number, number, number],
}
