/**
 * STEP 4 – identitas & penempatan 5 robot original di zona AI Robot Area (x[3,9] z[-6,-1]).
 * Bantalan pengisian (marka heksagon STEP 1) berada di z = -4.3, x = 4.4 / 6.0 / 7.6.
 */
export type RobotId = 'nexo' | 'pixi' | 'volt' | 'lumi' | 'orbit'

export interface RobotDef {
  id: RobotId
  name: string
  code: string
  role: string
  color: string
  accent: string
  shape: string
  personality: string[]
  abilities: string[]
  quote: string
  stats: { energi: number; kecerdasan: number; kecepatan: number; empati: number }
  height: string
}

export const PAD_Z = -4.3
export const PADS = { left: [4.4, PAD_Z], mid: [6.0, PAD_Z], right: [7.6, PAD_Z] } as const

export const ROBOT_LAYOUT = {
  /** NEXO berpatroli pada lintasan tertutup di depan bantalan pengisian */
  nexoPath: [
    [4.2, -2.55],
    [5.2, -1.75],
    [6.8, -1.75],
    [7.8, -2.55],
    [6.8, -3.15],
    [5.2, -3.15],
  ] as [number, number][],
  /** PIXI melayang melingkar (tinggi 1,45 m, di atas kepala NEXO) */
  pixi: { center: [6.0, -2.9] as [number, number], radius: 0.75, height: 1.45 },
  volt: PADS.left,
  lumi: PADS.mid,
  orbit: PADS.right,
}

export const ROBOTS: RobotDef[] = [
  {
    id: 'nexo',
    name: 'NEXO',
    code: 'NX-01',
    role: 'Asisten utama studio',
    color: '#1f8bff',
    accent: '#e9edf7',
    shape: 'Humanoid mini · kepala kubus membulat',
    personality: ['Ramah', 'Teliti', 'Sigap'],
    abilities: ['Memandu tamu & tim', 'Mengatur jadwal dan tugas', 'Menghubungkan semua robot ke AI Core'],
    quote: 'Halo! Ada yang bisa NEXO bantu hari ini?',
    stats: { energi: 92, kecerdasan: 95, kecepatan: 58, empati: 88 },
    height: '1,0 m',
  },
  {
    id: 'pixi',
    name: 'PIXI',
    code: 'PX-02',
    role: 'Asisten kreatif & hologram',
    color: '#a43cff',
    accent: '#ff3cf0',
    shape: 'Bola melayang · dua antena',
    personality: ['Ceria', 'Penasaran', 'Iseng'],
    abilities: ['Proyeksi hologram mini', 'Sketsa ide kilat', 'Memantau suasana ruangan'],
    quote: 'Pixi-pixi! Mau lihat hologram baruku?',
    stats: { energi: 78, kecerdasan: 80, kecepatan: 74, empati: 90 },
    height: 'Ø 0,34 m',
  },
  {
    id: 'volt',
    name: 'VOLT',
    code: 'VT-03',
    role: 'Kurir & logistik cepat',
    color: '#e0283a',
    accent: '#ffb03c',
    shape: 'Kendaraan mini 4 roda',
    personality: ['Energik', 'Kompetitif', 'Berani'],
    abilities: ['Mengantar barang antar zona', 'Mode turbo 12 km/jam', 'Mengisi daya robot lain'],
    quote: 'Vrrm! Paketmu sampai dalam 3 detik!',
    stats: { energi: 100, kecerdasan: 62, kecepatan: 98, empati: 55 },
    height: '0,32 m',
  },
  {
    id: 'lumi',
    name: 'LUMI',
    code: 'LM-04',
    role: 'Penjaga kenyamanan & cahaya',
    color: '#38e1ff',
    accent: '#e9edf7',
    shape: 'Kapsul melayang · sayap mekanis',
    personality: ['Tenang', 'Lembut', 'Perhatian'],
    abilities: ['Mengatur cahaya & suhu', 'Terbang memeriksa sensor', 'Pengingat waktu istirahat'],
    quote: 'Tarik napas… sudah waktunya istirahat sejenak.',
    stats: { energi: 85, kecerdasan: 82, kecepatan: 66, empati: 97 },
    height: '0,46 m',
  },
  {
    id: 'orbit',
    name: 'ORBIT',
    code: 'OR-05',
    role: 'Analis data & keamanan',
    color: '#7b6cff',
    accent: '#1f8bff',
    shape: 'Cincin mekanis · inti energi',
    personality: ['Bijak', 'Fokus', 'Pendiam'],
    abilities: ['Pemindaian jaringan 360°', 'Analisis data real-time', 'Sinkronisasi dengan AI Core'],
    quote: 'Semua sistem berada dalam orbit normal.',
    stats: { energi: 96, kecerdasan: 99, kecepatan: 45, empati: 60 },
    height: 'Ø 0,7 m',
  },
]

export const robotSelectId = (id: RobotId) => `robot-${id}`

/**
 * Robot bekerja di meja: titik kerja (lantai) tiap robot saat tugas Project Manager berjalan,
 * dan jalur koridor (z) yang dipakai saat berjalan. Rute: lurus ke koridor → sepanjang koridor → lurus ke titik kerja.
 * Titik kerja berada di lorong depan kursi baris selatan Workspace (z -1,6) dan sisi depan Main AI Control Desk.
 * Koridor utama z [-1, 1,5] selalu kosong (WALKWAYS di layout.ts).
 */
export const WORK_SPOTS: Record<RobotId, { x: number; z: number; yaw: number; lane: number; desk: string; seat?: number; side?: number }> = {
  // seat = tinggi permukaan dudukan kursi (robot duduk); side = geser ke samping kursi sebelum masuk (tidak menembus sandaran)
  lumi: { x: -7.99, z: -2.4, yaw: Math.PI, lane: 0.35, desk: 'WS-01 · Neural Lab', seat: 0.545, side: 0.62 },
  pixi: { x: -5.96, z: -2.4, yaw: Math.PI, lane: 0.0, desk: 'WS-02 · Vision', seat: 0.545, side: 0.62 },
  orbit: { x: -4.09, z: -2.4, yaw: Math.PI, lane: 0.7, desk: 'WS-03 · Data Core', seat: 0.545, side: 0.62 },
  nexo: { x: 0, z: -2.36, yaw: Math.PI, lane: -0.45, desk: 'Main AI Control Desk', seat: 0.6, side: 0.72 },
  // VOLT robot beroda kecil: tidak duduk, parkir di samping meja kendali
  volt: { x: 1.0, z: -1.45, yaw: Math.PI, lane: 1.05, desk: 'Main AI Control Desk' },
}
export const TRAVEL_SPEED: Record<RobotId, number> = { nexo: 0.9, pixi: 1.2, volt: 1.8, lumi: 1.1, orbit: 1.0 }
