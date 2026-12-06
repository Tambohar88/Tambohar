/**
 * Gaya video "Kartun 3D" – dunia 3D + tokoh khas NEO (blangkon batik, syal bergaris), dirender Claude di cloud
 * dengan tools/kartun (Remotion + three.js). Tipe di sini sama dengan tools/kartun/src/neo/types.ts.
 * Tebakan otomatis per adegan = tools/production/kartun.py (auto_k3d) – ubah keduanya bersamaan.
 */
export type PlaceId =
  | 'es-basis' | 'es-kapal' | 'es-dinding' | 'es-padang' | 'es-hijau'
  | 'desa-rumah' | 'desa-sawah' | 'desa-pasar' | 'desa-hutan'
  | 'kota-jalan' | 'kota-gedung' | 'kota-taman' | 'pantai'
export type CamId = 'lebar' | 'sedang' | 'dekat' | 'udara' | 'orbit' | 'geser' | 'naik'
export type Role = 'penjelajah' | 'pelaut' | 'perwira' | 'ilmuwan' | 'warga' | 'wanita' | 'anak' | 'tentara' | 'penguin'
export type Act = 'diam' | 'jalan' | 'lambai' | 'kaget' | 'duduk'
export type Mood = 'netral' | 'senang' | 'tertawa' | 'kaget' | 'serius' | 'cemas' | 'sedih' | 'bingung'
export type TagColor = 'merah' | 'kuning' | 'hijau' | 'hitam'
export type World = 'antartika' | 'desa' | 'kota' | 'pantai'
/** pilihan dunia di pengaturan: 'otomatis' = dipilih dari isi cerita */
export type WorldPick = World | 'otomatis'
export interface CastMember { who: Role; mood: Mood; act: Act }
export interface K3dScene {
  place: PlaceId
  cam: CamId
  light: 'day' | 'golden'
  cast: CastMember[]
  tag?: { text: string; color: TagColor } | null
  snow?: boolean
}
export interface KartunSettings { world: WorldPick; topic: string; hookA: string; hookB: string }

export const WORLD_PICKS: { id: WorldPick; label: string }[] = [
  { id: 'otomatis', label: 'Otomatis (sesuai cerita)' },
  { id: 'antartika', label: 'Antartika' },
  { id: 'desa', label: 'Desa' },
  { id: 'kota', label: 'Kota' },
  { id: 'pantai', label: 'Pantai' },
]
export const WORLDS: { id: World; label: string }[] = [
  { id: 'antartika', label: 'Antartika' },
  { id: 'desa', label: 'Desa' },
  { id: 'kota', label: 'Kota' },
  { id: 'pantai', label: 'Pantai' },
]
export const PLACES: { id: PlaceId; label: string; world: World }[] = [
  { id: 'es-basis', label: 'Markas ekspedisi (pondok, tenda, bendera)', world: 'antartika' },
  { id: 'es-kapal', label: 'Kapal & pesawat di tepi es', world: 'antartika' },
  { id: 'es-dinding', label: 'Dinding es raksasa', world: 'antartika' },
  { id: 'es-padang', label: 'Padang es + penguin', world: 'antartika' },
  { id: 'es-hijau', label: 'Tanah hijau di balik es', world: 'antartika' },
  { id: 'desa-rumah', label: 'Rumah-rumah desa', world: 'desa' },
  { id: 'desa-sawah', label: 'Sawah', world: 'desa' },
  { id: 'desa-pasar', label: 'Pasar', world: 'desa' },
  { id: 'desa-hutan', label: 'Hutan', world: 'desa' },
  { id: 'kota-jalan', label: 'Jalan kota', world: 'kota' },
  { id: 'kota-gedung', label: 'Gedung tinggi', world: 'kota' },
  { id: 'kota-taman', label: 'Taman kota', world: 'kota' },
  { id: 'pantai', label: 'Pantai', world: 'pantai' },
]
export const CAMS: { id: CamId; label: string }[] = [
  { id: 'lebar', label: 'Lebar (suasana)' },
  { id: 'sedang', label: 'Sedang (tokoh)' },
  { id: 'dekat', label: 'Dekat (wajah)' },
  { id: 'udara', label: 'Dari udara' },
  { id: 'orbit', label: 'Memutar' },
  { id: 'geser', label: 'Menggeser' },
  { id: 'naik', label: 'Naik / reveal' },
]
export const ROLES: { id: Role; label: string }[] = [
  { id: 'penjelajah', label: 'Penjelajah (parka kuning)' },
  { id: 'pelaut', label: 'Pelaut' },
  { id: 'perwira', label: 'Perwira berkumis' },
  { id: 'ilmuwan', label: 'Ilmuwan' },
  { id: 'warga', label: 'Warga pria' },
  { id: 'wanita', label: 'Wanita berhijab' },
  { id: 'anak', label: 'Anak' },
  { id: 'tentara', label: 'Tentara' },
  { id: 'penguin', label: 'Penguin' },
]
export const ACTS: { id: Act; label: string }[] = [
  { id: 'diam', label: 'Berdiri' },
  { id: 'jalan', label: 'Berjalan' },
  { id: 'lambai', label: 'Melambai' },
  { id: 'kaget', label: 'Kaget (tangan ke atas)' },
  { id: 'duduk', label: 'Duduk' },
]
export const MOODS: { id: Mood; label: string }[] = [
  { id: 'netral', label: 'Netral' }, { id: 'senang', label: 'Senang' }, { id: 'tertawa', label: 'Tertawa' }, { id: 'kaget', label: 'Kaget' },
  { id: 'serius', label: 'Serius' }, { id: 'cemas', label: 'Cemas' }, { id: 'sedih', label: 'Sedih' }, { id: 'bingung', label: 'Bingung' },
]
export const TAG_COLORS: { id: TagColor; label: string; bg: string }[] = [
  { id: 'kuning', label: 'Kuning', bg: '#FFD23F' }, { id: 'merah', label: 'Merah', bg: '#E3262B' }, { id: 'hijau', label: 'Hijau', bg: '#2E9E4F' }, { id: 'hitam', label: 'Hitam', bg: '#1C0609' },
]

const KW_PLACE: [RegExp, PlaceId][] = [
  [/kapal|laut|pelabuhan|armada|pesawat|bandara|operasi/i, 'es-kapal'],
  [/dinding|tembok|tebing|gunung es|raksasa/i, 'es-dinding'],
  [/hijau|oasis|danau|dunia lain|tersembunyi|surga/i, 'es-hijau'],
  [/penguin|padang|badai|salju|kutub|antar?tika/i, 'es-padang'],
  [/markas|basis|pangkalan|kamp|stasiun|ekspedisi|tenda/i, 'es-basis'],
  [/sawah|padi|petani|ladang/i, 'desa-sawah'],
  [/pasar|jual|dagang|warung/i, 'desa-pasar'],
  [/hutan|pohon|rimba/i, 'desa-hutan'],
  [/desa|kampung|rumah/i, 'desa-rumah'],
  [/pantai|pulau|ombak/i, 'pantai'],
  [/gedung|kantor|perusahaan|pencakar/i, 'kota-gedung'],
  [/taman|park/i, 'kota-taman'],
  [/kota|jalan|mobil|lalu lintas/i, 'kota-jalan'],
]
const KW_ROLE: [RegExp, Role][] = [
  [/pelaut|angkatan laut|kapal/i, 'pelaut'], [/laksamana|jenderal|komandan|perwira|kapten/i, 'perwira'], [/ilmuwan|peneliti|profesor|dokter/i, 'ilmuwan'],
  [/tentara|prajurit|pasukan|militer/i, 'tentara'], [/anak|siswa|murid/i, 'anak'], [/ibu|wanita|perempuan|gadis/i, 'wanita'],
  [/penguin/i, 'penguin'], [/penjelajah|ekspedisi|pendaki|petualang/i, 'penjelajah'], [/warga|orang|penduduk|petani|pedagang/i, 'warga'],
]
const KW_MOOD: [RegExp, Mood][] = [
  [/kaget|mengejutkan|terkejut|aneh|misteri|rahasia/i, 'kaget'], [/lucu|tertawa|konyol/i, 'tertawa'], [/takut|cemas|bahaya|hilang/i, 'cemas'],
  [/sedih|gagal|mati|tewas|tragis/i, 'sedih'], [/rumor|konon|benarkah|\?/i, 'bingung'], [/misi|operasi|resmi|perintah/i, 'serius'], [/berhasil|senang|indah/i, 'senang'],
]
const KW_WORLD: [World, RegExp][] = [
  ['antartika', /antar?tika|kutub|es\b|salju|beku|penguin|gletser|ekspedisi/gi],
  ['pantai', /pantai|pulau|ombak|laut|nelayan|pesisir/gi],
  ['kota', /kota|gedung|jalan raya|mobil|kantor|perusahaan|modern|apartemen/gi],
  ['desa', /desa|kampung|sawah|petani|hutan|pasar|gunung|candi|situs|kerajaan|raja/gi],
]
/** dunia cerita dari seluruh teks adegan (kata kunci terbanyak); bawaan desa */
export function detectWorld(texts: string[]): World {
  const all = texts.join(' ')
  let best: World = 'desa', n = 0
  for (const [w, rx] of KW_WORLD) {
    const c = (all.match(rx) || []).length
    if (c > n) { best = w; n = c }
  }
  return best
}
export const resolveWorld = (pick: WorldPick | undefined, scenes: { label?: string; narration?: string; onScreen?: string }[]): World =>
  pick && pick !== 'otomatis' ? pick : detectWorld(scenes.map((s) => [s.label, s.narration, s.onScreen].filter(Boolean).join(' ')))
const pick = <T,>(rules: [RegExp, T][], text: string, d: T) => rules.find(([rx]) => rx.test(text))?.[1] ?? d
const WORLD_HOME: Record<World, PlaceId> = { antartika: 'es-basis', desa: 'desa-rumah', kota: 'kota-jalan', pantai: 'pantai' }

/** tebakan otomatis adegan kartun dari teks adegan (sama dengan auto_k3d di kartun.py) */
export function autoK3d(scene: { label?: string; narration?: string; onScreen?: string }, i: number, n: number, world: World): K3dScene {
  const text = [scene.label, scene.narration, scene.onScreen].filter(Boolean).join(' ')
  let place = pick(KW_PLACE, text, WORLD_HOME[world])
  // lokasi tetap di dunia cerita; pantai & desa boleh saling pinjam (pantai hanya punya 1 lokasi)
  const pw = PLACES.find((p) => p.id === place)?.world
  if (pw !== world && !(world === 'pantai' && pw === 'desa') && !(world === 'desa' && pw === 'pantai')) place = WORLD_HOME[world]
  const role = pick(KW_ROLE, text, place.startsWith('es-') ? 'penjelajah' : 'warga')
  const mood = pick(KW_MOOD, text, 'netral')
  const cams: CamId[] = ['lebar', 'sedang', 'dekat', 'orbit', 'geser', 'sedang', 'dekat', 'naik']
  const cam: CamId = i === 0 ? 'lebar' : i === n - 1 ? 'naik' : cams[i % cams.length]
  const count = cam === 'dekat' ? 1 : /ribu|pasukan/i.test(text) ? 3 : cam === 'sedang' || cam === 'orbit' ? 2 : 1
  let cast: CastMember[] = Array.from({ length: count }, (_, j) => ({ who: j === 0 ? role : role === 'perwira' ? 'pelaut' : role, mood, act: mood === 'kaget' && j === 0 ? 'kaget' : 'diam' }))
  if (cam === 'geser') cast = [{ who: role, mood, act: 'jalan' }]
  const y = text.match(/\b(1[0-9]{3}|20[0-9]{2})\b/)
  return { place, cam, light: i === n - 1 ? 'golden' : 'day', cast, tag: y ? { text: 'TAHUN ' + y[1], color: 'kuning' } : null, snow: place === 'es-padang' || place === 'es-dinding' }
}

const inList = <T extends string>(list: { id: T }[], v: unknown): v is T => list.some((x) => x.id === v)
export function sanitizeK3d(k: unknown): K3dScene | undefined {
  if (!k || typeof k !== 'object') return undefined
  const x = k as Record<string, unknown>
  if (!inList(PLACES, x.place) || !inList(CAMS, x.cam)) return undefined
  const cast = (Array.isArray(x.cast) ? x.cast : []).slice(0, 5).flatMap((c) => {
    const m = (c ?? {}) as Record<string, unknown>
    return inList(ROLES, m.who) ? [{ who: m.who, mood: inList(MOODS, m.mood) ? m.mood : 'netral', act: inList(ACTS, m.act) ? m.act : 'diam' } as CastMember] : []
  })
  const t = x.tag as Record<string, unknown> | null | undefined
  const tag = t && typeof t.text === 'string' && t.text.trim() ? { text: t.text.trim().toUpperCase().slice(0, 28), color: inList(TAG_COLORS, t.color) ? t.color : 'kuning' as TagColor } : null
  return { place: x.place, cam: x.cam, light: x.light === 'golden' ? 'golden' : 'day', cast, tag, snow: !!x.snow }
}
export function sanitizeKartun(k: unknown, fallbackTopic = ''): KartunSettings {
  const x = (k ?? {}) as Record<string, unknown>
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
  return { world: inList(WORLD_PICKS, x.world) ? x.world : 'otomatis', topic: s(x.topic, 30) || fallbackTopic.slice(0, 30), hookA: s(x.hookA, 26), hookB: s(x.hookB, 26) }
}
