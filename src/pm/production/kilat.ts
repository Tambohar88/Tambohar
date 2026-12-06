import { ACTS, autoK3d, CAMS, detectWorld, MOODS, PLACES, ROLES, sanitizeK3d, TAG_COLORS, type K3dScene, type World } from './kartun'
import { TTS_WPS } from './catalog'

/**
 * Kartun 3D Otomatis: pengguna cukup memberi JUDUL. Claude menulis cerita pendek, lalu memilih sendiri
 * dunia, lokasi, kamera, tokoh, ekspresi & label tiap adegan (pilihan hanya dari katalog engine).
 */
export interface KilatScene { label: string; narration: string; k3d: K3dScene }
export interface KilatStory { topic: string; hookA: string; hookB: string; world: World; scenes: KilatScene[] }

export const KILAT_DURATIONS = [30, 60, 90, 120, 180] as const
export const durLabel = (d: number) => (d < 60 ? `${d} dtk` : d % 60 ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')} mnt` : `${d / 60} mnt`)
/** perkiraan lama render Claude (≈ 27 dtk kerja per 1 dtk video di mesin 4 CPU) */
export const renderMinutes = (d: number) => Math.max(5, Math.round((d * 27) / 60 / 5) * 5)
/** adegan pertama = HOOK 3 detik */
export const HOOK_SEC = 3

export function kilatPrompt(title: string, sec: number, idea = ''): string {
  const words = Math.round(sec * TTS_WPS * 0.92)
  const scenes = Math.max(5, Math.min(45, Math.round(sec / 3.8)))
  const list = (xs: { id: string; label: string }[]) => xs.map((x) => `${x.id} (${x.label})`).join('; ')
  return [
    'Anda penulis cerita video pendek (Shorts/Reels/TikTok 9:16) berbahasa Indonesia untuk animasi kartun 3D.',
    `JUDUL dari pengguna: "${title}"`,
    idea ? `Catatan tambahan pengguna: ${idea}` : '',
    '',
    `Tulis cerita yang memikat (fakta/kisah menarik, lucu atau menegangkan) sekitar ${words} kata total narasi, dibagi ${scenes} adegan.`,
    'ADEGAN 1 = HOOK 3 DETIK (paling penting untuk views): narasi MAKS 7 kata – fakta mengejutkan / pertanyaan yang bikin penasaran / janji jawaban (mis. "Kapal ini hilang tanpa jejak… kenapa?"). Kamera dekat atau udara, tokoh dengan emosi kuat (kaget/cemas/bingung), tag merah singkat. hookA + hookB = judul besar 2 baris di layar selama hook (maks 4 kata per baris, hookB diakhiri ? atau !).',
    'Adegan berikutnya: bangun rasa penasaran, ada kejutan di tengah, jangan bertele-tele. Adegan terakhir = penutup + ajakan komentar. Kalimat pendek, jelas, enak dibacakan.',
    'Emosi tokoh HARUS mengikuti isi narasi tiap adegan (senang/tertawa saat lucu atau berhasil, sedih saat kehilangan, cemas saat bahaya, kaget saat kejutan).',
    'Lalu SUTRADARAI sendiri setiap adegan (pengguna tidak memilih apa pun). Pakai HANYA nilai dari daftar ini:',
    `- place: ${list(PLACES)}`,
    '  (pilih lokasi yang paling cocok dengan cerita; tetap di satu dunia: es-* = Antartika/kutub, desa-* = desa/sejarah/alam, kota-* = kota/modern, pantai = laut/pulau)',
    `- cam: ${list(CAMS)}  (variasikan; adegan 1 biasanya lebar)`,
    '- light: day | golden',
    `- cast (0–3 tokoh), who: ${list(ROLES)}`,
    `  mood: ${MOODS.map((m) => m.id).join(' | ')}  (sesuaikan emosi: senang/tertawa saat lucu, sedih/cemas saat tragis, kaget saat kejutan)`,
    `  act: ${ACTS.map((a) => a.id).join(' | ')}`,
    `- tag: label singkat di layar (maks 3 kata, HURUF BESAR) atau null; color: ${TAG_COLORS.map((t) => t.id).join(' | ')}`,
    '- snow: true hanya untuk adegan bersalju',
    '',
    'Balas HANYA JSON (tanpa teks lain, tanpa ```), bentuk:',
    '{"topic":"2-3 KATA TOPIK","hookA":"baris judul atas","hookB":"baris judul bawah?","scenes":[{"label":"nama adegan","narration":"...","place":"...","cam":"...","light":"day","snow":false,"cast":[{"who":"warga","mood":"senang","act":"diam"}],"tag":{"text":"TAHUN 1946","color":"kuning"}}]}',
  ].filter((l) => l !== null).join('\n')
}

/** ambil cerita dari jawaban Claude; adegan yang pengaturannya tidak valid diisi tebakan otomatis */
export function parseKilat(text: string, title: string): KilatStory {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('Claude tidak mengembalikan cerita yang bisa dibaca. Coba lagi.')
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(text.slice(a, b + 1))
  } catch {
    throw new Error('Format cerita dari Claude rusak. Coba lagi.')
  }
  const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')
  const rows = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 50).map((s) => (s ?? {}) as Record<string, unknown>).filter((s) => str(s.narration, 600))
  if (rows.length < 2) throw new Error('Cerita dari Claude terlalu pendek. Coba lagi.')
  const world = detectWorld([title, ...rows.map((s) => str(s.narration, 600))])
  // dunia dominan dari lokasi yang dipilih Claude (lebih tepat daripada kata kunci)
  const votes = new Map<World, number>()
  for (const s of rows) {
    const w = PLACES.find((p) => p.id === s.place)?.world
    if (w) votes.set(w, (votes.get(w) ?? 0) + 1)
  }
  const top = [...votes.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? world
  const scenes = rows.map((s, i) => {
    const label = str(s.label, 60) || `Adegan ${i + 1}`
    const narration = str(s.narration, 600)
    // pilihan Claude dipertahankan; hanya lokasi/kamera yang tidak valid diganti tebakan (dunia yang sama)
    const guess = autoK3d({ label, narration }, i, rows.length, top)
    const okPlace = PLACES.some((p) => p.id === s.place)
    const k3d = sanitizeK3d({ ...s, place: okPlace ? s.place : guess.place, cam: CAMS.some((c) => c.id === s.cam) ? s.cam : guess.cam }) ?? guess
    return { label, narration, k3d }
  })
  return {
    topic: str(raw.topic, 30).toUpperCase() || title.toUpperCase().slice(0, 30),
    hookA: str(raw.hookA, 26).toUpperCase(),
    hookB: str(raw.hookB, 26).toUpperCase(),
    world: top,
    scenes,
  }
}
