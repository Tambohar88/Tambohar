/**
 * Sutradara Cerita NEO (Storytelling-Based Dynamic Visual Director).
 *
 * Alur: naskah Storytelling (atau judul) → Claude membaca SELURUH cerita → membagi adegan → menentukan lokasi,
 * waktu, suasana, tokoh & aktivitas, kamera, objek dan transisi tiap adegan → NEO memeriksa konsistensi tokoh dan
 * variasi visual (memperbaiki pengulangan tanpa alasan) → storyboard ditampilkan untuk disetujui pengguna →
 * baru setelah disetujui masuk antrean render Kartun 3D.
 *
 * Narasi TIDAK ditulis ulang oleh Claude: naskah dipecah menjadi kalimat bernomor dan Claude hanya memilih rentang
 * kalimat per adegan, sehingga voice over selalu sama persis dengan naskah pengguna.
 */
import CAT from './k3d-catalog.json'
import {
  ACTS, CAMS, FXS, guessAct, guessFx, guessMood, guessPlace, MOODS, pickCam, placeLabel, placeWorld, PLACES, PROPS, ROLES,
  sanitizeK3d, TRANS, WATER,
  type Act, type CamId, type CastMember, type K3dScene, type PlaceId, type Role, type Trans, type World,
} from './kartun'

export type Genre = 'sejarah' | 'misteri' | 'perang' | 'dokumenter' | 'petualangan' | 'drama' | 'komedi'
export const GENRES: { id: Genre; label: string; music: 'misteri' | 'semangat' | 'dokumenter' | 'tenang'; look: string; cams: CamId[]; trans: Trans[] }[] = [
  { id: 'sejarah', label: 'Film sejarah', music: 'dokumenter', look: 'hangat keemasan, establishing shot lebar, kamera tenang & megah', cams: ['lebar', 'udara', 'rendah', 'dolly-in', 'pan'], trans: ['gelap', 'larut', 'waktu'] },
  { id: 'misteri', label: 'Misteri', music: 'misteri', look: 'malam/kabut, close-up wajah, dolly-in pelan, kejutan kilat putih', cams: ['ekstrim', 'dolly-in', 'pan', 'tinggi', 'dekat'], trans: ['gelap', 'putih', 'larut'] },
  { id: 'perang', label: 'Perang dramatis', music: 'semangat', look: 'sudut rendah, kamera mengikuti pasukan, whip-pan cepat', cams: ['rendah', 'ikut', 'geser', 'udara', 'ekstrim'], trans: ['geser', 'putih', 'gelap'] },
  { id: 'dokumenter', label: 'Dokumenter profesional', music: 'dokumenter', look: 'rapi & informatif, pan dan tilt perlahan, aerial', cams: ['lebar', 'pan', 'tilt', 'udara', 'sedang'], trans: ['larut', 'potong'] },
  { id: 'petualangan', label: 'Petualangan dinamis', music: 'semangat', look: 'bergerak terus, tracking, sudut rendah heroik', cams: ['geser', 'ikut', 'udara', 'rendah', 'orbit'], trans: ['geser', 'potong'] },
  { id: 'drama', label: 'Drama emosional', music: 'tenang', look: 'close-up emosi, over-the-shoulder saat dialog, sudut tinggi saat sedih', cams: ['dekat', 'bahu', 'dolly-in', 'tinggi', 'sedang'], trans: ['larut', 'gelap'] },
  { id: 'komedi', label: 'Komedi', music: 'semangat', look: 'cerah, reaksi wajah dekat, orbit & zoom cepat', cams: ['sedang', 'dekat', 'orbit', 'dolly-in', 'lebar'], trans: ['putih', 'geser', 'potong'] },
]
export const genre = (g: Genre) => GENRES.find((x) => x.id === g) ?? GENRES[0]

export interface Character { name: string; who: Role; desc: string }
export interface DirectorInfo {
  source: 'judul' | 'naskah'
  genre: Genre
  /** identitas visual cerita (1 kalimat) */
  look: string
  characters: Character[]
  /** hasil pemeriksaan konsistensi & variasi: apa yang diperiksa dan diperbaiki otomatis */
  report: string[]
  stats: { scenes: number; places: number; cams: number; staticPct: number }
  createdAt: number
  /** diisi saat pengguna menyetujui storyboard (lalu render) */
  approvedAt?: number | null
}
export interface DirectedScene {
  label: string
  narration: string
  /** deskripsi visual: apa yang tampak & bergerak */
  visual: string
  k3d: K3dScene
  /** latar sengaja sama dengan adegan sebelumnya (kesinambungan cerita) */
  continuity: boolean
}
export interface Direction { info: DirectorInfo; scenes: DirectedScene[]; topic: string; hookA: string; hookB: string; world: World }

// ------------------------------------------------------------ naskah → kalimat bernomor
/** pecah naskah menjadi kalimat (petunjuk [..] & label bernomor dibuang dari narasi) */
export function splitSentences(text: string): string[] {
  const lines = text.replace(/\r/g, '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
    // baris judul adegan seperti "1. Hook" / "Adegan 2:" tanpa kalimat → bukan narasi
    .filter((l) => !(/^(\d+[.)]|adegan\s+\d+|scene\s+\d+)\s*[^.!?]{0,40}:?$/i.test(l) && l.split(/\s+/).length <= 6))
  const out: string[] = []
  for (const l of lines) {
    const clean = l.replace(/\[[^\]]*\]/g, ' ').replace(/[*_#]/g, '').replace(/\s+/g, ' ').trim()
    if (!clean) continue
    const parts = clean.match(/[^.!?…]+(?:[.!?…]+["'”’)]*|$)/g) ?? [clean]
    for (const p of parts) { const s = p.trim(); if (s && /[\p{L}\p{N}]/u.test(s)) out.push(s) }
  }
  // kalimat sangat pendek digabung ke kalimat sebelumnya (mis. "Tunggu." tetap utuh bila diawal)
  return out.reduce<string[]>((acc, s) => {
    if (acc.length && s.split(/\s+/).length <= 2 && !/[?!]$/.test(s)) acc[acc.length - 1] += ' ' + s
    else acc.push(s)
    return acc
  }, [])
}

const list = (xs: { id: string; label: string }[]) => xs.map((x) => `${x.id} (${x.label})`).join('; ')

const CATALOG_RULES = () => [
  'Pakai HANYA nilai dari katalog mesin animasi ini:',
  `- place: ${list(PLACES)}`,
  `- cam: ${list(CAMS)}`,
  `- cast.who: ${list(ROLES)}`,
  `- cast.act: ${list(ACTS)}`,
  `- cast.mood: ${MOODS.map((m) => m.id).join(' | ')}`,
  `- props (0–3, objek yang TAMPAK): ${list(PROPS)}`,
  `- fx (suasana, atau null): ${list(FXS)}`,
  `- trans (transisi MASUK ke adegan): ${list(TRANS)}`,
  '- time: siang | senja | malam',
]

const DIRECTOR_RULES = [
  'ATURAN SUTRADARA (wajib):',
  '1. Baca SELURUH cerita dulu: pahami urutan kejadian, lokasi tiap kejadian, pergantian waktu, tokoh, dan suasana.',
  '2. Buat adegan baru setiap kali lokasi, waktu, aksi, atau sudut pandang berubah. Satu adegan = 1–3 kalimat.',
  '3. Visual harus MENGGAMBARKAN apa yang diceritakan: prajurit berjalan di hutan → place desa-hutan, act jalan, cam ikut; berpindah ke kerajaan → istana/balairung; peperangan → medan-perang + pasukan + act serang; tokoh berbicara → act bicara (cam bahu bila 2 tokoh).',
  '4. JANGAN memakai satu latar untuk seluruh video. Latar sama berturut-turut hanya bila cerita memang masih di tempat itu (isi "continuity": true).',
  '5. Variasikan kamera sesuai emosi: lebar/udara untuk memperkenalkan lokasi baru, dekat/ekstrim untuk emosi & kejutan, rendah untuk tokoh berkuasa/aksi, tinggi untuk tokoh lemah/sedih, ikut/geser untuk perjalanan, bahu untuk dialog, dolly-in untuk ketegangan, dolly-out untuk penutup. Jangan mengulang kamera yang sama di dua adegan berurutan.',
  '6. Tokoh TIDAK boleh berdiri diam seperti patung: pilih act yang sesuai narasi (jalan, lari, bicara, menoleh, tunjuk, obor, serang, berlutut, kaget…). "diam" hanya bila tokoh memang diam/menunggu.',
  '7. Emosi (mood) mengikuti narasi: takut, sedih, marah, senang, kaget, serius…',
  '8. Konsistensi tokoh: beri setiap tokoh utama "name" tetap dan "who" tetap di semua adegan (daftarkan di "characters"). Jangan mengganti peran/penampilan tokoh utama tanpa alasan cerita.',
  '9. Waktu & suasana: malam → time "malam" (fx malam otomatis), tambahkan fx kabut/hujan/badai bila cerita menyebutnya atau untuk suasana misteri.',
  '10. Transisi: gelap saat pindah tempat/waktu, waktu saat lompatan waktu ("bertahun-tahun kemudian"), putih untuk kejutan, geser untuk aksi cepat, larut untuk peralihan lembut, potong untuk aliran biasa.',
  '11. Identitas visual sesuai genre: sejarah terasa film sejarah, misteri terasa misterius, perang dramatis, dokumenter profesional, petualangan dinamis.',
  '12. "visual": 1 kalimat deskripsi apa yang tampak & bergerak (tokoh, lingkungan, objek, kamera).',
]

const SCENE_SHAPE = '{"label":"nama adegan","visual":"…","place":"…","time":"siang","fx":null,"cam":"…","cast":[{"name":"Arya","who":"tentara","mood":"serius","act":"jalan"}],"props":["obor"],"trans":"gelap","continuity":false,"tag":null}'

/** prompt mode NASKAH: pengguna memberi Storytelling, Claude hanya membagi & menyutradarai (narasi tidak diubah) */
export function directorPrompt(title: string, sentences: string[], idea = ''): string {
  return [
    'Anda adalah gabungan Sutradara Film, Sinematografer, Sutradara Animasi, dan Storyboard Artist untuk video kartun 3D berbahasa Indonesia.',
    `JUDUL: "${title}"`,
    idea ? `Catatan pengguna: ${idea}` : '',
    '',
    'NASKAH STORYTELLING (kalimat bernomor). Narasi TIDAK boleh diubah – Anda hanya membagi kalimat ke adegan:',
    ...sentences.map((s, i) => `${i + 1}. ${s}`),
    '',
    `Bagi SEMUA kalimat 1–${sentences.length} secara berurutan ke dalam adegan (setiap kalimat tepat satu kali). Tiap adegan memakai "sentences": [nomor awal, nomor akhir].`,
    ...DIRECTOR_RULES,
    ...CATALOG_RULES(),
    '',
    'Balas HANYA JSON (tanpa teks lain, tanpa ```), bentuk:',
    `{"genre":"sejarah|misteri|perang|dokumenter|petualangan|drama|komedi","look":"identitas visual 1 kalimat","characters":[{"name":"Arya","who":"tentara","desc":"prajurit muda, tokoh utama"}],"scenes":[${SCENE_SHAPE.replace('{"label"', '{"sentences":[1,2],"label"')}]}`,
  ].filter((l) => l !== '').join('\n')
}

/** potongan aturan untuk mode JUDUL (Claude menulis cerita + menyutradarai) – dipakai kilat.ts */
export function directorRulesForStory(): string[] {
  return [...DIRECTOR_RULES, ...CATALOG_RULES()]
}
export const SCENE_SHAPE_STORY = SCENE_SHAPE.replace('{"label"', '{"narration":"…","label"')

// ------------------------------------------------------------ jawaban Claude → adegan
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')
function jsonOf(text: string): Record<string, unknown> {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('Claude tidak mengembalikan storyboard yang bisa dibaca. Coba lagi.')
  try {
    return JSON.parse(text.slice(a, b + 1))
  } catch {
    throw new Error('Format storyboard dari Claude rusak. Coba lagi.')
  }
}
const GEN_IDS = GENRES.map((g) => g.id)

/** satu baris adegan dari Claude → K3dScene valid (waktu → cahaya & suasana). Pilihan Claude dipertahankan;
 *  hanya lokasi/kamera yang tidak dikenal mesin diganti tebakan dari narasi. */
function toK3d(s: Record<string, unknown>, characters: Character[], narration: string, i: number, n: number, world: World): K3dScene {
  const time = str(s.time, 10)
  const cast = (Array.isArray(s.cast) ? s.cast : []).map((c) => {
    const m = { ...((c ?? {}) as Record<string, unknown>) }
    const ch = characters.find((x) => x.name.toLowerCase() === str(m.name, 24).toLowerCase())
    if (ch) m.who = ch.who // konsistensi: peran tokoh bernama selalu dari daftar tokoh
    return m
  })
  const fb = fallbackK3d(narration, i, n, world)
  const okPlace = PLACES.some((p) => p.id === s.place), okCam = CAMS.some((c) => c.id === s.cam)
  const k = sanitizeK3d({
    ...s, cast,
    place: okPlace ? s.place : fb.place,
    cam: okCam ? s.cam : fb.cam,
    light: time === 'senja' || time === 'malam' ? 'golden' : s.light === 'golden' ? 'golden' : 'day',
    fx: s.fx ?? (time === 'malam' ? 'malam' : null),
    props: Array.isArray(s.props) ? s.props : [],
    trans: s.trans ?? 'potong',
  })
  return k ?? fb
}

/** mode NASKAH: rentang kalimat → narasi persis; kalimat yang terlewat digabung ke adegan terdekat */
export function parseDirector(text: string, sentences: string[], world: World): Direction {
  const raw = jsonOf(text)
  const characters = parseCharacters(raw.characters)
  const rows = (Array.isArray(raw.scenes) ? raw.scenes : []).map((s) => (s ?? {}) as Record<string, unknown>)
  if (!rows.length) throw new Error('Storyboard dari Claude kosong. Coba lagi.')
  const N = sentences.length
  // rentang kalimat: dibuat berurutan & menutup 1..N tanpa celah/tumpang-tindih
  let next = 1
  const scenes: DirectedScene[] = []
  rows.forEach((s, i) => {
    const r = Array.isArray(s.sentences) ? s.sentences.map(Number).filter((x) => Number.isFinite(x)) : []
    let end = Math.min(N, Math.max(next, Math.round(r[r.length - 1] ?? r[0] ?? next)))
    if (i === rows.length - 1) end = N
    if (next > N) return
    const narration = sentences.slice(next - 1, end).join(' ')
    next = end + 1
    const k3d = toK3d(s, characters, narration, scenes.length, rows.length, world)
    scenes.push({ label: str(s.label, 60) || `Adegan ${scenes.length + 1}`, narration, visual: str(s.visual, 240), k3d, continuity: s.continuity === true })
  })
  return finish(raw, scenes, characters, world, 'naskah')
}

/** mode JUDUL: narasi ditulis Claude (dipakai Kartun 3D Otomatis) */
export function parseStoryDirection(text: string, world: World): Direction & { raw: Record<string, unknown> } {
  const raw = jsonOf(text)
  const characters = parseCharacters(raw.characters)
  const rows = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 60).map((s) => (s ?? {}) as Record<string, unknown>).filter((s) => str(s.narration, 600))
  if (rows.length < 2) throw new Error('Cerita dari Claude terlalu pendek. Coba lagi.')
  const scenes = rows.map((s, i) => {
    const narration = str(s.narration, 600)
    return { label: str(s.label, 60) || `Adegan ${i + 1}`, narration, visual: str(s.visual, 240), k3d: toK3d(s, characters, narration, i, rows.length, world), continuity: s.continuity === true }
  })
  return { ...finish(raw, scenes, characters, world, 'judul'), raw }
}

function parseCharacters(v: unknown): Character[] {
  const out: Character[] = []
  for (const c of Array.isArray(v) ? v : []) {
    const m = (c ?? {}) as Record<string, unknown>
    const name = str(m.name, 24), who = ROLES.find((r) => r.id === m.who)?.id
    if (name && who && !out.some((x) => x.name.toLowerCase() === name.toLowerCase())) out.push({ name, who, desc: str(m.desc, 120) })
  }
  return out.slice(0, 8)
}

function fallbackK3d(narration: string, i: number, n: number, world: World): K3dScene {
  const homes = (CAT.worldPlaces as Record<World, PlaceId[]>)[world] ?? (CAT.worldPlaces as Record<World, PlaceId[]>).desa
  const g = guessPlace(narration), gw = g ? placeWorld(g) : null
  const place = g && (gw === world || (gw === 'umum' && world !== 'antartika')) ? g : homes[Math.floor(i / 2) % homes.length]
  const act = guessAct(narration) ?? 'diam', mood = guessMood(narration) ?? 'netral'
  return { place, cam: pickCam(i, n, act, mood, 'warga', 1, []), light: 'day', cast: [{ who: 'warga', mood, act }], tag: null, props: [], fx: guessFx(narration), trans: 'potong' }
}

function finish(raw: Record<string, unknown>, scenes: DirectedScene[], characters: Character[], world: World, source: 'judul' | 'naskah'): Direction {
  const g = (GEN_IDS as string[]).includes(raw.genre as string) ? (raw.genre as Genre) : 'sejarah'
  const checked = checkVariety(scenes, characters, g)
  const votes = new Map<World, number>()
  for (const s of checked.scenes) { const w = placeWorld(s.k3d.place); if (w && w !== 'umum') votes.set(w, (votes.get(w) ?? 0) + 1) }
  const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? world
  return {
    scenes: checked.scenes,
    info: { source, genre: g, look: str(raw.look, 160) || genre(g).look, characters, report: checked.report, stats: checked.stats, createdAt: Date.now(), approvedAt: null },
    topic: str(raw.topic, 30).toUpperCase(), hookA: str(raw.hookA, 26).toUpperCase(), hookB: str(raw.hookB, 26).toUpperCase(), world: top,
  }
}

// ------------------------------------------------------------ pemeriksa konsistensi & variasi visual
const PLACE_RULES = CAT.rules.place as [string, PlaceId][]
const TIME_JUMP = /bertahun-tahun|beberapa (hari|minggu|bulan|tahun)|tahun kemudian|lama kemudian|keesokan(nya| hari)|seiring waktu|puluhan tahun|berabad/i
const isNight = (k: K3dScene) => k.fx === 'malam' || k.fx === 'badai'
const moving = (a: Act) => ['jalan', 'lari', 'serang', 'obor'].includes(a)

/**
 * Periksa & perbaiki otomatis:
 *  1. tokoh bernama selalu berperan sama (konsistensi),
 *  2. latar sama berturut-turut tanpa alasan cerita,
 *  3. kamera berulang,
 *  4. tokoh terlalu sering diam / aktivitas tidak sesuai narasi,
 *  5. transisi yang tidak alami (pindah waktu/tempat tanpa transisi).
 * Adegan bertanda continuity (latar memang berlanjut) tidak dipaksa berganti latar.
 */
export function checkVariety(input: DirectedScene[], characters: Character[], g: Genre = 'sejarah'): { scenes: DirectedScene[]; report: string[]; stats: DirectorInfo['stats'] } {
  const scenes = input.map((s) => ({ ...s, k3d: { ...s.k3d, cast: s.k3d.cast.map((c) => ({ ...c })), props: [...(s.k3d.props ?? [])] } }))
  const report: string[] = []
  const n = scenes.length
  const no = (i: number) => `Adegan ${i + 1}`

  // 1. konsistensi tokoh: nama → peran pertama kali muncul (atau dari daftar tokoh)
  const roleOf = new Map<string, Role>(characters.map((c) => [c.name.toLowerCase(), c.who]))
  scenes.forEach((s, i) => s.k3d.cast.forEach((c) => {
    if (!c.name) return
    const key = c.name.toLowerCase(), r = roleOf.get(key)
    if (!r) roleOf.set(key, c.who)
    else if (r !== c.who) { report.push(`${no(i)}: ${c.name} tampil sebagai "${c.who}" → disamakan "${r}" (konsistensi tokoh)`); c.who = r }
  }))

  // 2a. latar harus sesuai narasi: narasi menyebut tempat yang jelas berbeda (bukan "tetangganya") → ikuti narasi
  scenes.forEach((s, i) => {
    const here = whereText(s.narration)
    const hint = guessPlace(here)
    if (hint && hint !== s.k3d.place && !placeMentioned(s.k3d.place, here + ' ' + s.visual) && placeOk(hint, s) && !s.continuity) {
      report.push(`${no(i)}: narasi berlangsung di "${placeLabel(hint)}", bukan "${placeLabel(s.k3d.place)}" → latar disesuaikan`)
      s.k3d.place = hint
    }
  })
  // 2. latar: berturut-turut tanpa alasan → ikuti petunjuk narasi; >2 berturut-turut tanpa continuity → ganti
  for (let i = 1; i < n; i++) {
    const s = scenes[i], prev = scenes[i - 1]
    if (s.k3d.place !== prev.k3d.place || s.continuity) continue
    const hint = guessPlace(s.narration + ' ' + s.visual)
    if (hint && hint !== s.k3d.place && placeOk(hint, s)) {
      report.push(`${no(i)}: latar sama dengan adegan sebelumnya padahal narasi menunjuk "${placeLabel(hint)}" → diganti`)
      s.k3d.place = hint
      continue
    }
    const run = i >= 2 && scenes[i - 2].k3d.place === s.k3d.place && !scenes[i - 1].continuity
    if (run) {
      const alt = altPlace(s.k3d.place, scenes, i)
      if (alt) { report.push(`${no(i)}: latar "${placeLabel(s.k3d.place)}" dipakai 3× berturut-turut tanpa alasan → diganti "${placeLabel(alt)}"`); s.k3d.place = alt }
    }
  }

  // 3. aktivitas sesuai narasi: setiap kata kerja yang ditemukan diberikan ke tokoh yang disebut di kalimatnya
  scenes.forEach((s, i) => {
    const people = s.k3d.cast.filter((c) => c.who !== 'penguin')
    if (!people.length) return
    const sents = (s.narration.match(/[^.!?…]+[.!?…]*/g) ?? [s.narration]).map((x) => x.trim())
    const used = new Set<CastMember>()
    const wants = sents.map((sen) => ({ sen, want: guessAct(sen) })).filter((x) => x.want) as { sen: string; want: Act }[]
    const nameIn = (c: CastMember, sen: string) => !!c.name && sen.toLowerCase().includes(c.name.toLowerCase().split(' ').slice(-1)[0])
    // dua putaran: kalimat yang menyebut nama tokoh dulu, sisanya ke tokoh yang belum mendapat gerakan
    for (const pass of [true, false]) for (const { sen, want } of wants) {
      const named = people.find((c) => !used.has(c) && nameIn(c, sen))
      if (pass !== !!named) continue
      // sudah terpenuhi: tokoh dengan gerakan yang sama (atau gerakan berpindah lain, mis. obor/lari saat "berjalan")
      const have = people.find((c) => !used.has(c) && (c.act === want || (want === 'jalan' && moving(c.act))))
      if (have) { used.add(have); continue }
      // pilihan sutradara yang sudah bergerak tidak ditimpa, kecuali kalimat menyebut nama tokoh itu
      const who = named ?? people.find((c) => !used.has(c) && c.act === 'diam')
      if (!who) continue
      report.push(`${no(i)}: narasi menyebut aktivitas "${ACTS.find((a) => a.id === want)?.label}" → ${who.name ?? 'tokoh'} diberi gerakan itu`)
      who.act = want
      used.add(who)
      if (moving(want) && people.length > 1 && !named) people.forEach((c) => { if (c.act === 'diam' && !used.has(c)) c.act = want })
    }
  })
  const isStatic = (s: DirectedScene) => s.k3d.cast.length > 0 && s.k3d.cast.every((c) => c.act === 'diam')
  let statics = scenes.filter(isStatic).length
  if (statics > Math.max(1, Math.round(n * 0.25))) {
    let fixed = 0
    scenes.forEach((s, i) => {
      if (!isStatic(s) || statics <= Math.round(n * 0.25)) return
      const lead = s.k3d.cast[0]
      lead.act = s.k3d.cast.length >= 2 ? 'bicara' : (['menoleh', 'tunjuk', 'jalan'] as Act[])[i % 3]
      statics--; fixed++
    })
    if (fixed) report.push(`${fixed} adegan tokohnya hanya berdiri diam → diberi gerakan (bicara/menoleh/menunjuk/berjalan)`)
  }

  // 4. kamera: tidak sama dengan adegan sebelumnya; satu kamera maks ±35% adegan
  const G = genre(g)
  const count = new Map<CamId, number>()
  scenes.forEach((s, i) => {
    const prev = scenes[i - 1]?.k3d.cam, lim = Math.max(2, Math.ceil(n * 0.35))
    if ((prev && s.k3d.cam === prev) || (count.get(s.k3d.cam) ?? 0) >= lim) {
      const lead = s.k3d.cast[0]
      const cands: CamId[] = [
        pickCam(i, n, lead?.act ?? 'diam', lead?.mood ?? 'netral', lead?.who ?? 'warga', s.k3d.cast.length, s.k3d.props ?? []),
        ...G.cams, 'sedang', 'lebar', 'dekat', 'orbit', 'pan', 'tilt', 'dolly-in', 'udara',
      ]
      const alt = cands.find((c) => c !== prev && c !== s.k3d.cam && (count.get(c) ?? 0) < lim && camFits(c, s))
      if (alt) { report.push(`${no(i)}: kamera "${s.k3d.cam}" berulang → "${alt}"`); s.k3d.cam = alt }
    }
    count.set(s.k3d.cam, (count.get(s.k3d.cam) ?? 0) + 1)
  })

  // 5. transisi: lompatan waktu / pindah siang↔malam / pindah tempat
  scenes.forEach((s, i) => {
    if (!i) { s.k3d.trans = 'potong'; return }
    const prev = scenes[i - 1].k3d, t = s.k3d.trans ?? 'potong'
    if (TIME_JUMP.test(s.narration) && t !== 'waktu') { s.k3d.trans = 'waktu'; report.push(`${no(i)}: lompatan waktu di narasi → transisi "lompatan waktu"`) }
    else if (t === 'potong' && isNight(prev) !== isNight(s.k3d)) { s.k3d.trans = 'gelap'; report.push(`${no(i)}: pergantian siang/malam → transisi fade gelap`) }
    else if (t === 'potong' && prev.place !== s.k3d.place && i % 3 === 0) s.k3d.trans = G.trans[i % G.trans.length]
  })
  // kapal hanya di lokasi berair
  scenes.forEach((s) => { if (s.k3d.props?.includes('kapal') && !WATER.includes(s.k3d.place)) s.k3d.props = s.k3d.props.filter((p) => p !== 'kapal') })

  const stats = {
    scenes: n,
    places: new Set(scenes.map((s) => s.k3d.place)).size,
    cams: new Set(scenes.map((s) => s.k3d.cam)).size,
    staticPct: n ? Math.round((scenes.filter(isStatic).length / n) * 100) : 0,
  }
  if (!report.length) report.push('Tidak ada pengulangan visual yang perlu diperbaiki.')
  return { scenes, report, stats }
}

const camFits = (c: CamId, s: DirectedScene) => {
  if (c === 'bahu') return s.k3d.cast.length >= 2
  if (c === 'ikut' || c === 'geser') return s.k3d.cast.some((m) => moving(m.act))
  if (c === 'dekat' || c === 'ekstrim') return s.k3d.cast.length > 0
  return true
}
const placeOk = (p: PlaceId, s: DirectedScene) => !(s.k3d.props?.includes('kapal') && !WATER.includes(p))
/** lokasi yang "bertetangga" dalam cerita (alternatif yang masih masuk akal bila latar harus berganti) */
const RELATED: PlaceId[][] = [
  ['istana', 'balairung', 'menara', 'kota-kuno'],
  ['medan-perang', 'menara', 'desa-hutan', 'gunung'],
  ['laut', 'pelabuhan', 'pantai', 'pantai-karang'],
  ['desa-rumah', 'ruang', 'desa-sawah', 'desa-pasar', 'desa-hutan'],
  ['kota-jalan', 'kota-taman', 'kota-gedung', 'ruang'],
  ['candi', 'gunung', 'desa-hutan', 'kota-kuno'],
  ['es-basis', 'es-padang', 'es-kapal', 'es-dinding', 'es-hijau'],
]
/** buang tujuan perjalanan ("menuju kerajaan") agar tidak dianggap lokasi kejadian */
const whereText = (t: string) => (/di sana|setiba|sesampai|tiba di/i.test(t) ? t : t.replace(/\b(menuju|ke arah|pergi ke|berangkat ke|berlari menuju|kembali ke)\s+[^,.!?]*/gi, ' '))
const PLACE_RX = new Map(PLACE_RULES.map(([rx, id]) => [id, new RegExp(rx, 'i')]))
const placeMentioned = (p: PlaceId, t: string) => !!PLACE_RX.get(p)?.test(t)
function altPlace(cur: PlaceId, scenes: DirectedScene[], i: number): PlaceId | null {
  const near = new Set([scenes[i - 1]?.k3d.place, scenes[i - 2]?.k3d.place, scenes[i + 1]?.k3d.place])
  const group = RELATED.find((g) => g.includes(cur)) ?? RELATED[3]
  const opts = group.filter((p) => p !== cur && !near.has(p) && placeOk(p, scenes[i]))
  return opts[i % Math.max(1, opts.length)] ?? null
}

/** ringkasan satu adegan untuk storyboard */
export function describeCast(cast: CastMember[]): string {
  if (!cast.length) return 'tanpa tokoh (suasana)'
  return cast.map((c) => `${c.name ?? ROLES.find((r) => r.id === c.who)?.label ?? c.who} – ${ACTS.find((a) => a.id === c.act)?.label.toLowerCase() ?? c.act}, ${c.mood}`).join(' · ')
}
