import { extractJson } from '../script/parse'
import type { Character, Location, SceneSlot, SceneVisual, Storyboard } from './types'

const str = (v: unknown, max = 1500) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '')
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

export const emptyScene = (clips = 1): SceneVisual => ({ visual: '', characters: [], location: '', imagePrompt: '', animationPrompt: '', camera: '', lighting: '', transition: 'cut', clips: Array(clips).fill('') })

/** normalisasi storyboard (dari Claude atau DB) agar jumlah adegan = jumlah adegan naskah */
export function normalizeStoryboard(raw: unknown, slots: SceneSlot[]): Storyboard | null {
  const r = obj(raw)
  const seenC = new Set<string>()
  const characters: Character[] = arr(r.characters).slice(0, 12).map((c, i) => {
    const o = obj(c)
    let id = str(o.id, 12) || 'C' + (i + 1)
    if (seenC.has(id)) id = 'C' + (i + 1) + 'x'
    seenC.add(id)
    return { id, name: str(o.name, 80) || 'Karakter ' + (i + 1), role: str(o.role, 160), appearance: str(o.appearance, 800) }
  })
  const seenL = new Set<string>()
  const locations: Location[] = arr(r.locations).slice(0, 20).map((l, i) => {
    const o = obj(l)
    let id = str(o.id, 12) || 'L' + (i + 1)
    if (seenL.has(id)) id = 'L' + (i + 1) + 'x'
    seenL.add(id)
    return { id, name: str(o.name, 80) || 'Lokasi ' + (i + 1), description: str(o.description, 800) }
  })
  const rawScenes = arr(r.scenes).map(obj)
  const byN = (n: number, i: number) => rawScenes.find((s) => Number(s.n) === n) ?? rawScenes[i]
  let found = 0
  const scenes: SceneVisual[] = slots.map((slot, i) => {
    const s = byN(slot.n, i)
    if (!s) return emptyScene(slot.clips)
    found++
    const anim = str(s.animationPrompt)
    let clips = arr(s.clips).map((x) => str(x)).filter(Boolean).slice(0, slot.clips)
    if (!clips.length) clips = [anim]
    while (clips.length < slot.clips) clips.push(clips[clips.length - 1])
    return {
      visual: str(s.visual),
      characters: arr(s.characters).map((x) => str(x, 12)).filter(Boolean).slice(0, 8),
      location: str(s.location, 12),
      imagePrompt: str(s.imagePrompt),
      animationPrompt: anim || clips[0],
      camera: str(s.camera, 200),
      lighting: str(s.lighting, 300),
      transition: str(s.transition, 120) || 'cut',
      clips,
    }
  })
  if (!slots.length || found < Math.ceil(slots.length / 2)) return null
  const sg = obj(r.styleGuide)
  return {
    title: str(r.title, 160) || 'Storyboard',
    styleGuide: { look: str(sg.look, 400), palette: str(sg.palette, 300), lighting: str(sg.lighting, 300), lens: str(sg.lens, 200) },
    characters,
    locations,
    scenes,
  }
}

export const parseStoryboard = (text: string, slots: SceneSlot[]) => normalizeStoryboard(extractJson(text), slots)
