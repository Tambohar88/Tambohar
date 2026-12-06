/**
 * Gaya video "Kartun 3D" – dunia 3D + tokoh khas NEO (blangkon batik, syal bergaris), dirender Claude di cloud
 * dengan tools/kartun (Remotion + three.js). Tipe di sini sama dengan tools/kartun/src/neo/types.ts.
 * Katalog (lokasi, kamera, tokoh, aksi, objek, suasana, transisi) dan aturan kata kunci ada di SATU file
 * bersama: ./k3d-catalog.json – juga dibaca renderer (tools/production/kartun.py).
 */
import CAT from './k3d-catalog.json'

export type PlaceId =
  | 'es-basis' | 'es-kapal' | 'es-dinding' | 'es-padang' | 'es-hijau'
  | 'desa-rumah' | 'desa-sawah' | 'desa-pasar' | 'desa-hutan'
  | 'kota-jalan' | 'kota-gedung' | 'kota-taman' | 'pantai'
  | 'laut' | 'pantai-karang' | 'istana'
  | 'gunung' | 'kota-kuno' | 'ruang' | 'balairung' | 'medan-perang' | 'pelabuhan' | 'candi' | 'menara'
/** objek cerita yang muncul di adegan (sesuai naskah) */
export type PropId = 'kapal' | 'perahu' | 'batu-orang' | 'peti' | 'kuda' | 'kuda-putih' | 'api' | 'pasukan' | 'obor' | 'bendera' | 'tenda'
/** suasana: malam, hujan, badai (petir) atau kabut */
export type Fx = 'malam' | 'hujan' | 'badai' | 'kabut'
/** transisi MASUK ke adegan */
export type Trans = 'potong' | 'gelap' | 'putih' | 'geser' | 'larut' | 'waktu'
export type CamId = 'lebar' | 'sedang' | 'dekat' | 'udara' | 'orbit' | 'geser' | 'naik'
  | 'ekstrim' | 'rendah' | 'tinggi' | 'ikut' | 'dolly-in' | 'dolly-out' | 'pan' | 'tilt' | 'bahu'
export type Role = 'penjelajah' | 'pelaut' | 'perwira' | 'ilmuwan' | 'warga' | 'wanita' | 'anak' | 'tentara' | 'penguin' | 'raja' | 'ratu' | 'pengawal'
export type Act = 'diam' | 'jalan' | 'lambai' | 'kaget' | 'duduk' | 'lari' | 'bicara' | 'tunjuk' | 'menoleh' | 'obor' | 'serang' | 'berlutut'
export type Mood = 'netral' | 'senang' | 'tertawa' | 'kaget' | 'serius' | 'cemas' | 'sedih' | 'bingung' | 'marah' | 'takut'
export type TagColor = 'merah' | 'kuning' | 'hijau' | 'hitam'
export type World = 'antartika' | 'desa' | 'kota' | 'pantai'
/** pilihan dunia di pengaturan: 'otomatis' = dipilih dari isi cerita */
export type WorldPick = World | 'otomatis'
/** name = identitas tokoh: tokoh dengan nama sama tampil sama (wajah, pakaian) di semua adegan */
export interface CastMember { who: Role; mood: Mood; act: Act; name?: string }
export interface K3dScene {
  place: PlaceId
  cam: CamId
  light: 'day' | 'golden'
  cast: CastMember[]
  tag?: { text: string; color: TagColor } | null
  snow?: boolean
  props?: PropId[]
  fx?: Fx | null
  trans?: Trans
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
export const PLACES = CAT.places as { id: PlaceId; label: string; world: World | 'umum' }[]
export const CAMS = CAT.cams as { id: CamId; label: string }[]
export const ROLES = CAT.roles as { id: Role; label: string }[]
export const ACTS = CAT.acts as { id: Act; label: string }[]
export const MOODS = CAT.moods as { id: Mood; label: string }[]
export const PROPS = CAT.props as { id: PropId; label: string }[]
export const FXS = CAT.fxs as { id: Fx; label: string }[]
export const TRANS = CAT.trans as { id: Trans; label: string }[]
export const TAG_COLORS: { id: TagColor; label: string; bg: string }[] = [
  { id: 'kuning', label: 'Kuning', bg: '#FFD23F' }, { id: 'merah', label: 'Merah', bg: '#E3262B' }, { id: 'hijau', label: 'Hijau', bg: '#2E9E4F' }, { id: 'hitam', label: 'Hitam', bg: '#1C0609' },
]
export const WATER = CAT.water as PlaceId[]
const WORLD_PLACES = CAT.worldPlaces as Record<World, PlaceId[]>
export const placeWorld = (p: PlaceId) => PLACES.find((x) => x.id === p)?.world
export const placeLabel = (p: PlaceId) => PLACES.find((x) => x.id === p)?.label ?? p

const rules = <T,>(rows: string[][]): [RegExp, T][] => rows.map(([rx, v]) => [new RegExp(rx, 'i'), v as T])
const KW_PLACE = rules<PlaceId>(CAT.rules.place)
const KW_ROLE = rules<Role>(CAT.rules.role)
const KW_MOOD = rules<Mood>(CAT.rules.mood)
export const KW_ACT = rules<Act>(CAT.rules.act)
const KW_PROP = rules<PropId>(CAT.rules.prop)
const KW_FX = rules<Fx>(CAT.rules.fx)
const KW_WORLD: [World, RegExp][] = CAT.rules.world.map(([w, rx]) => [w as World, new RegExp(rx, 'gi')])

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
export const pick = <T,>(rules: [RegExp, T][], text: string, d: T) => rules.find(([rx]) => rx.test(text))?.[1] ?? d
/** tebakan dari teks: lokasi, aksi, suasana & objek (dipakai juga oleh pemeriksa variasi) */
export const guessPlace = (text: string) => pick<PlaceId | null>(KW_PLACE, text, null)
export const guessAct = (text: string) => pick<Act | null>(KW_ACT, text, null)
export const guessMood = (text: string) => pick<Mood | null>(KW_MOOD, text, null)
export const guessFx = (text: string) => pick<Fx | null>(KW_FX, text, null)

/** kamera sesuai isi adegan (sama dengan pick_cam di kartun.py) */
export function pickCam(i: number, n: number, act: Act, mood: Mood, role: Role, count: number, props: PropId[]): CamId {
  if (i === 0) return 'lebar'
  if (i === n - 1) return 'dolly-out'
  if (props.includes('pasukan') && (act === 'jalan' || act === 'obor' || act === 'lari')) return 'ikut'
  if (act === 'jalan' || act === 'lari') return 'geser'
  if (act === 'bicara') return count >= 2 ? 'bahu' : 'sedang'
  if (mood === 'kaget' || mood === 'takut') return i % 2 ? 'ekstrim' : 'dekat'
  if (act === 'serang' || mood === 'marah' || role === 'raja') return 'rendah'
  if (mood === 'sedih') return i % 2 ? 'tinggi' : 'dolly-in'
  return (['sedang', 'dolly-in', 'orbit', 'pan', 'udara', 'tilt', 'lebar', 'dekat'] as CamId[])[i % 8]
}

/** tebakan otomatis adegan kartun dari teks adegan (sama dengan auto_k3d di kartun.py) */
export function autoK3d(scene: { label?: string; narration?: string; onScreen?: string }, i: number, n: number, world: World): K3dScene {
  const text = [scene.label, scene.narration, scene.onScreen].filter(Boolean).join(' ')
  const homes = WORLD_PLACES[world] ?? WORLD_PLACES.desa
  const rot = homes[Math.floor(i / 2) % homes.length] // tanpa petunjuk: latar berganti tiap 2 adegan
  let place = pick(KW_PLACE, text, rot)
  const pw = placeWorld(place)
  if (world === 'antartika' && pw === 'umum') place = place === 'laut' || place === 'pelabuhan' ? 'es-kapal' : rot
  else if (pw !== world && pw !== 'umum' && !(world === 'pantai' && pw === 'desa') && !(world === 'desa' && pw === 'pantai')) place = rot
  const props: PropId[] = []
  for (const [rx, v] of KW_PROP) if (rx.test(text) && !props.includes(v) && !(v === 'kuda' && props.includes('kuda-putih'))) props.push(v)
  props.splice(3)
  if (props.includes('kapal') && !WATER.includes(place)) place = world === 'antartika' ? 'es-kapal' : 'pantai'
  const fx = pick<Fx | null>(KW_FX, text, null)
  const role = pick(KW_ROLE, text, place.startsWith('es-') ? 'penjelajah' : 'warga')
  const mood = pick(KW_MOOD, text, 'netral')
  let act = pick<Act>(KW_ACT, text, 'diam')
  if (mood === 'kaget' && act === 'diam') act = 'kaget'
  let count = /ribu|pasukan|rombongan/i.test(text) && !props.includes('pasukan') ? 3 : act === 'bicara' || /\bdan\b|bersama|mereka/i.test(text) ? 2 : 1
  const cam = pickCam(i, n, act, mood, role, count, props)
  if (cam === 'dekat' || cam === 'ekstrim') count = 1
  const second: Role = role !== 'wanita' ? 'wanita' : 'warga'
  const cast: CastMember[] = Array.from({ length: count }, (_, j) => ({
    who: j === 0 ? role : role === 'perwira' ? 'pelaut' : act === 'bicara' ? second : role,
    mood,
    act: j === 0 || ['jalan', 'lari', 'serang', 'obor'].includes(act) ? act : 'diam',
  }))
  const y = text.match(/\b(1[0-9]{3}|20[0-9]{2})\b/)
  return {
    place, cam, light: i === n - 1 || fx === 'malam' ? 'golden' : 'day', cast, tag: y ? { text: 'TAHUN ' + y[1], color: 'kuning' } : null,
    snow: place === 'es-padang' || place === 'es-dinding', props, fx, trans: 'potong',
  }
}

const inList = <T extends string>(list: { id: T }[], v: unknown): v is T => list.some((x) => x.id === v)
export function sanitizeK3d(k: unknown): K3dScene | undefined {
  if (!k || typeof k !== 'object') return undefined
  const x = k as Record<string, unknown>
  if (!inList(PLACES, x.place) || !inList(CAMS, x.cam)) return undefined
  const cast = (Array.isArray(x.cast) ? x.cast : []).slice(0, 5).flatMap((c) => {
    const m = (c ?? {}) as Record<string, unknown>
    if (!inList(ROLES, m.who)) return []
    const name = typeof m.name === 'string' ? m.name.replace(/\s+/g, ' ').trim().slice(0, 24) : ''
    return [{ who: m.who, mood: inList(MOODS, m.mood) ? m.mood : 'netral', act: inList(ACTS, m.act) ? m.act : 'diam', ...(name ? { name } : {}) } as CastMember]
  })
  const t = x.tag as Record<string, unknown> | null | undefined
  const tag = t && typeof t.text === 'string' && t.text.trim() ? { text: t.text.trim().toUpperCase().slice(0, 28), color: inList(TAG_COLORS, t.color) ? t.color : 'kuning' as TagColor } : null
  const props = (Array.isArray(x.props) ? x.props : []).filter((v, i, a): v is PropId => inList(PROPS, v) && a.indexOf(v) === i).slice(0, 4)
  const out: K3dScene = { place: x.place, cam: x.cam, light: x.light === 'golden' ? 'golden' : 'day', cast, tag, snow: !!x.snow }
  if (Array.isArray(x.props)) out.props = WATER.includes(x.place) ? props : props.filter((v) => v !== 'kapal')
  if ('fx' in x) out.fx = inList(FXS, x.fx) ? x.fx : null
  if (inList(TRANS, x.trans)) out.trans = x.trans
  return out
}
export function sanitizeKartun(k: unknown, fallbackTopic = ''): KartunSettings {
  const x = (k ?? {}) as Record<string, unknown>
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
  return { world: inList(WORLD_PICKS, x.world) ? x.world : 'otomatis', topic: s(x.topic, 30) || fallbackTopic.slice(0, 30), hookA: s(x.hookA, 26), hookB: s(x.hookB, 26) }
}
