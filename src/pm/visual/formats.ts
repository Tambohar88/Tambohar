import { mmss } from '../script/estimate'
import { vstyle } from './catalog'
import { characterSheetPrompt, fullClipPrompts, fullImagePrompt } from './compose'
import { secs } from './scenes'
import type { SceneSlot, Storyboard, VisualSettings } from './types'

export type ExportFormat = 'flow' | 'img2vid' | 'image' | 'json' | 'csv'

export const FORMATS: { id: ExportFormat; label: string; desc: string }[] = [
  { id: 'flow', label: 'Google Flow', desc: 'Satu blok prompt per klip (teks → video). Tempel satu per satu di Flow.' },
  { id: 'img2vid', label: 'Gambar → Video', desc: 'Runway, Kling, Luma, Pika, Hailuo, dll.: buat gambar awal, lalu animasikan dengan prompt gerak.' },
  { id: 'image', label: 'Generator gambar', desc: 'Midjourney (dengan --ar), Imagen, Ideogram, DALL·E, Leonardo, dll.' },
  { id: 'json', label: 'JSON', desc: 'Storyboard lengkap untuk otomasi/API atau alat lain.' },
  { id: 'csv', label: 'CSV (shot list)', desc: 'Bisa dibuka di Google Sheets / Excel.' },
]

interface Ctx { sb: Storyboard; slots: SceneSlot[]; vs: VisualSettings; project: string }

const range = (s: SceneSlot) => `${mmss(s.start)}–${mmss(s.end)}`

function charSheets({ sb, vs }: Ctx) {
  if (!sb.characters.length) return []
  return ['REFERENSI KARAKTER (buat dulu, pakai sebagai gambar acuan agar wajah & pakaian konsisten):', ...sb.characters.map((c) => `• ${c.id} ${c.name}: ${characterSheetPrompt(sb, c, vs)}`), '']
}

function flow(c: Ctx) {
  const L = [`GOOGLE FLOW – ${c.sb.title} (${c.project})`, `Rasio ${c.vs.aspect} · klip maks ${c.vs.clipSec} dtk · gaya ${vstyle(c.vs.style).label}`, 'Narasi/voice-over direkam terpisah (Departemen Audio); prompt ini hanya untuk gambar bergerak.', '', ...charSheets(c)]
  c.sb.scenes.forEach((sc, i) => {
    const s = c.slots[i]
    const prompts = fullClipPrompts(c.sb, sc, s, c.vs)
    prompts.forEach((p, k) => {
      L.push(`ADEGAN ${s.n}${prompts.length > 1 ? ` · KLIP ${k + 1}/${prompts.length}` : ''} · ${range(s)} (${secs(s.duration)})`)
      L.push(p)
      L.push('')
    })
    L.push(`↳ Transisi ke adegan berikutnya: ${sc.transition}`)
    L.push('')
  })
  return L.join('\n').trim()
}

function img2vid(c: Ctx) {
  const L = [`GAMBAR → VIDEO – ${c.sb.title}`, `Rasio ${c.vs.aspect}. Langkah: (1) buat gambar awal dengan prompt gambar, (2) unggah gambar itu ke generator video, (3) pakai prompt gerak.`, '', ...charSheets(c)]
  c.sb.scenes.forEach((sc, i) => {
    const s = c.slots[i]
    L.push(`ADEGAN ${s.n} · ${range(s)} (${secs(s.duration)}) · ${s.clips} klip`)
    L.push(`1) Gambar awal: ${fullImagePrompt(c.sb, sc, c.vs)}`)
    fullClipPrompts(c.sb, sc, s, c.vs).forEach((p, k, a) => L.push(`2) Gerak${a.length > 1 ? ` klip ${k + 1}/${a.length}` : ''}: ${p}`))
    L.push(`Transisi: ${sc.transition}`)
    L.push('')
  })
  return L.join('\n').trim()
}

function image(c: Ctx) {
  const L = [`PROMPT GAMBAR – ${c.sb.title}`, 'Midjourney: pakai baris dengan --ar. Generator lain: hapus bagian --ar.', '', ...charSheets(c)]
  c.sb.scenes.forEach((sc, i) => L.push(`ADEGAN ${c.slots[i].n}: ${fullImagePrompt(c.sb, sc, c.vs)} --ar ${c.vs.aspect}`, ''))
  return L.join('\n').trim()
}

function json(c: Ctx) {
  return JSON.stringify(
    {
      project: c.project,
      title: c.sb.title,
      settings: { style: vstyle(c.vs.style).label, aspect: c.vs.aspect, clipSeconds: c.vs.clipSec },
      styleGuide: c.sb.styleGuide,
      characters: c.sb.characters.map((x) => ({ ...x, referencePrompt: characterSheetPrompt(c.sb, x, c.vs) })),
      locations: c.sb.locations,
      scenes: c.sb.scenes.map((sc, i) => {
        const s = c.slots[i]
        return {
          n: s.n, start: s.start, end: s.end, duration: s.duration, narration: s.narration, visual: sc.visual,
          characters: sc.characters, location: sc.location, camera: sc.camera, lighting: sc.lighting, transition: sc.transition,
          imagePrompt: fullImagePrompt(c.sb, sc, c.vs), animationPrompt: sc.animationPrompt, clipPrompts: fullClipPrompts(c.sb, sc, s, c.vs),
        }
      }),
    },
    null,
    2,
  )
}

const q = (s: string | number) => '"' + String(s).replace(/"/g, '""') + '"'
function csv(c: Ctx) {
  const rows = [['No', 'Mulai', 'Selesai', 'Durasi (dtk)', 'Narasi', 'Deskripsi visual', 'Prompt gambar', 'Prompt animasi', 'Kamera', 'Pencahayaan', 'Transisi', 'Jumlah klip']]
  c.sb.scenes.forEach((sc, i) => {
    const s = c.slots[i]
    rows.push([String(s.n), mmss(s.start), mmss(s.end), String(s.duration), s.narration, sc.visual, fullImagePrompt(c.sb, sc, c.vs), fullClipPrompts(c.sb, sc, s, c.vs).join(' || '), sc.camera, sc.lighting, sc.transition, String(sc.clips.length)])
  })
  return rows.map((r) => r.map(q).join(',')).join('\n')
}

export function exportAs(f: ExportFormat, c: Ctx): string {
  return { flow, img2vid, image, json, csv }[f](c)
}
