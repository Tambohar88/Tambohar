import { detectWorld, TAG_COLORS, type K3dScene, type World } from './kartun'
import { directorRulesForStory, parseStoryDirection, SCENE_SHAPE_STORY, type DirectorInfo } from './director'
import { TTS_WPS } from './catalog'

/**
 * Kartun 3D Otomatis: pengguna cukup memberi JUDUL. Claude menulis cerita pendek, lalu memilih sendiri
 * dunia, lokasi, kamera, tokoh, ekspresi & label tiap adegan (pilihan hanya dari katalog engine).
 */
export interface KilatScene { label: string; narration: string; k3d: K3dScene; visual?: string }
export interface KilatStory { topic: string; hookA: string; hookB: string; world: World; scenes: KilatScene[]; info: DirectorInfo }

export const KILAT_DURATIONS = [30, 60, 90, 120, 180] as const
export const durLabel = (d: number) => (d < 60 ? `${d} dtk` : d % 60 ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')} mnt` : `${d / 60} mnt`)
/** perkiraan lama render Claude (≈ 27 dtk kerja per 1 dtk video di mesin 4 CPU) */
export const renderMinutes = (d: number) => Math.max(5, Math.round((d * 27) / 60 / 5) * 5)
/** adegan pertama = HOOK 3 detik */
export const HOOK_SEC = 3

export function kilatPrompt(title: string, sec: number, idea = ''): string {
  const words = Math.round(sec * TTS_WPS * 0.92)
  const scenes = Math.max(5, Math.min(45, Math.round(sec / 3.8)))
  return [
    'Anda penulis cerita sekaligus Sutradara Film, Sinematografer dan Storyboard Artist untuk video pendek (Shorts/Reels/TikTok 9:16) berbahasa Indonesia, animasi kartun 3D.',
    `JUDUL dari pengguna: "${title}"`,
    idea ? `Catatan tambahan pengguna: ${idea}` : '',
    '',
    `Tulis cerita yang memikat (fakta/kisah menarik, lucu, misterius atau menegangkan) sekitar ${words} kata total narasi, dibagi ${scenes} adegan.`,
    'ADEGAN 1 = HOOK 3 DETIK (paling penting untuk views): narasi MAKS 7 kata – fakta mengejutkan / pertanyaan yang bikin penasaran / janji jawaban (mis. "Kapal ini hilang tanpa jejak… kenapa?"). Kamera dekat/ekstrim atau udara, tokoh dengan emosi kuat, tag merah singkat. hookA + hookB = judul besar 2 baris di layar selama hook (maks 4 kata per baris, hookB diakhiri ? atau !).',
    'Adegan berikutnya: bangun rasa penasaran, ada kejutan di tengah, jangan bertele-tele. Adegan terakhir = penutup + ajakan komentar. Kalimat pendek, jelas, enak dibacakan.',
    ...directorRulesForStory(),
    `- tag: label singkat di layar (maks 3 kata, HURUF BESAR) atau null; color: ${TAG_COLORS.map((t) => t.id).join(' | ')}`,
    '',
    'Balas HANYA JSON (tanpa teks lain, tanpa ```), bentuk:',
    `{"topic":"2-3 KATA TOPIK","hookA":"baris judul atas","hookB":"baris judul bawah?","genre":"sejarah|misteri|perang|dokumenter|petualangan|drama|komedi","look":"identitas visual 1 kalimat","characters":[{"name":"Dika","who":"anak","desc":"tokoh utama"}],"scenes":[${SCENE_SHAPE_STORY}]}`,
  ].filter((l) => l !== '').join('\n')
}

/** ambil cerita dari jawaban Claude; adegan disutradarai & diperiksa variasinya (director.ts) */
export function parseKilat(text: string, title: string): KilatStory {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('Claude tidak mengembalikan cerita yang bisa dibaca. Coba lagi.')
  let rough: Record<string, unknown>
  try {
    rough = JSON.parse(text.slice(a, b + 1))
  } catch {
    throw new Error('Format cerita dari Claude rusak. Coba lagi.')
  }
  const rows = (Array.isArray(rough.scenes) ? rough.scenes : []) as Record<string, unknown>[]
  const world = detectWorld([title, ...rows.map((s) => String(s?.narration ?? ''))])
  const d = parseStoryDirection(text, world)
  return {
    topic: d.topic || title.toUpperCase().slice(0, 30),
    hookA: d.hookA,
    hookB: d.hookB,
    world: d.world,
    scenes: d.scenes.map((s) => ({ label: s.label, narration: s.narration, k3d: s.k3d, visual: s.visual })),
    info: d.info,
  }
}
