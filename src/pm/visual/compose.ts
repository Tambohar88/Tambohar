import { vstyle } from './catalog'
import type { SceneSlot, SceneVisual, Storyboard, VisualSettings } from './types'

/**
 * Prompt final per adegan. Konsistensi karakter dijaga dengan menyisipkan deskripsi fisik
 * dari lembar karakter SECARA IDENTIK ke setiap prompt yang memuat karakter tersebut.
 */
const join = (...xs: (string | undefined | false)[]) => xs.filter(Boolean).map((x) => (x as string).trim().replace(/[.\s]+$/, '')).filter(Boolean).join('. ') + '.'

export function characterLock(sb: Storyboard, sc: SceneVisual) {
  const cs = sc.characters.map((id) => sb.characters.find((c) => c.id === id)).filter(Boolean) as Storyboard['characters']
  return cs.length ? 'Characters (keep identical in every shot): ' + cs.map((c) => `${c.name} – ${c.appearance}`).join('; ') : ''
}
export const locationText = (sb: Storyboard, sc: SceneVisual) => {
  const l = sb.locations.find((x) => x.id === sc.location)
  return l ? `Setting: ${l.name} – ${l.description}` : ''
}
const styleText = (sb: Storyboard, vs: VisualSettings) =>
  `Style: ${vstyle(vs.style).look}${sb.styleGuide.look ? ', ' + sb.styleGuide.look : ''}${sb.styleGuide.palette ? '; color palette: ' + sb.styleGuide.palette : ''}${sb.styleGuide.lens ? '; lens: ' + sb.styleGuide.lens : ''}`

export function fullImagePrompt(sb: Storyboard, sc: SceneVisual, vs: VisualSettings) {
  return join(sc.imagePrompt, characterLock(sb, sc), locationText(sb, sc), sc.lighting && 'Lighting: ' + sc.lighting, styleText(sb, vs), `Aspect ratio ${vs.aspect}`, 'No text, no subtitles, no watermark')
}

export function fullClipPrompts(sb: Storyboard, sc: SceneVisual, slot: SceneSlot, vs: VisualSettings) {
  const per = Math.round((slot.duration / sc.clips.length) * 10) / 10
  return sc.clips.map((c, i) =>
    join(
      sc.camera && 'Camera: ' + sc.camera,
      c || sc.animationPrompt,
      sc.clips.length > 1 && (i ? `Shot ${i + 1} of ${sc.clips.length}, continuous with the previous shot` : `Shot 1 of ${sc.clips.length}`),
      characterLock(sb, sc),
      locationText(sb, sc),
      sc.lighting && 'Lighting: ' + sc.lighting,
      styleText(sb, vs),
      `About ${per} seconds, aspect ratio ${vs.aspect}`,
      'No on-screen text, no subtitles',
    ),
  )
}

export function characterSheetPrompt(sb: Storyboard, c: Storyboard['characters'][number], vs: VisualSettings) {
  return join(`Character reference sheet of ${c.name}, ${c.appearance}`, 'front view, three-quarter view and side view, full body, neutral plain background', styleText(sb, vs), 'No text')
}
