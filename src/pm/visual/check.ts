import type { SceneSlot, Storyboard, VisualIssue } from './types'

/** cek kelengkapan & konsistensi storyboard (tanpa AI) */
export function checkStoryboard(sb: Storyboard, slots: SceneSlot[]): VisualIssue[] {
  const out: VisualIssue[] = []
  const cids = new Set(sb.characters.map((c) => c.id))
  const lids = new Set(sb.locations.map((l) => l.id))
  sb.characters.forEach((c) => !c.appearance && out.push({ level: 'warn', text: `Karakter ${c.name} belum punya deskripsi fisik – konsistensi antaradegan tidak terjamin.` }))
  sb.scenes.forEach((s, i) => {
    const n = slots[i]?.n ?? i + 1
    const miss = [!s.visual && 'deskripsi visual', !s.imagePrompt && 'prompt gambar', !s.animationPrompt && 'prompt animasi', !s.camera && 'gerakan kamera', !s.lighting && 'pencahayaan', !s.transition && 'transisi'].filter(Boolean)
    if (miss.length) out.push({ level: 'warn', text: `Adegan ${n}: belum ada ${miss.join(', ')}.` })
    s.characters.filter((id) => !cids.has(id)).forEach((id) => out.push({ level: 'warn', text: `Adegan ${n}: karakter "${id}" tidak ada di lembar karakter.` }))
    if (s.location && !lids.has(s.location)) out.push({ level: 'warn', text: `Adegan ${n}: lokasi "${s.location}" tidak ada di daftar latar.` })
  })
  const used = new Set(sb.scenes.flatMap((s) => s.characters))
  if (sb.characters.length)
    out.push({ level: 'info', text: `Konsistensi karakter: deskripsi fisik ${[...used].filter((id) => cids.has(id)).length} karakter disisipkan identik ke setiap prompt adegan yang memuatnya.` })
  if (!out.some((x) => x.level === 'warn')) out.push({ level: 'info', text: 'Semua adegan lengkap: visual, prompt gambar, prompt animasi, kamera, pencahayaan, transisi.' })
  return out
}
