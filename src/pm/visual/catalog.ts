import type { Project } from '../types'
import type { Aspect, VisualSettings, VisualStyle } from './types'

export const VSTYLES: { id: VisualStyle; label: string; look: string }[] = [
  { id: 'sinematik', label: 'Sinematik realistis', look: 'cinematic photorealistic, shallow depth of field, film grain' },
  { id: 'dokumenter', label: 'Dokumenter', look: 'documentary realism, natural colors, handheld authenticity' },
  { id: 'animasi-3d', label: 'Animasi 3D', look: 'stylized 3D animation, soft global illumination, high detail' },
  { id: 'ilustrasi-2d', label: 'Ilustrasi 2D', look: 'hand-painted 2D illustration, clean shapes, textured brushwork' },
  { id: 'anime', label: 'Anime', look: 'anime style, cel shading, expressive lighting' },
  { id: 'arsip', label: 'Arsip / vintage', look: 'vintage archival look, sepia tones, aged film texture' },
]
export const vstyle = (id: VisualStyle) => VSTYLES.find((s) => s.id === id) ?? VSTYLES[0]

export const ASPECTS: { id: Aspect; label: string }[] = [
  { id: '9:16', label: '9:16 vertikal' },
  { id: '16:9', label: '16:9 horizontal' },
  { id: '1:1', label: '1:1 persegi' },
  { id: '4:5', label: '4:5 feed' },
]
export const CLIP_SECS: VisualSettings['clipSec'][] = [5, 8, 10]

export const CAMERA_MOVES = ['static shot', 'slow push-in', 'slow pull-out', 'pan left', 'pan right', 'tilt up', 'tilt down', 'tracking shot', 'orbit', 'crane up', 'drone aerial', 'handheld', 'dolly zoom']
export const TRANSITIONS = ['cut', 'dissolve', 'fade to black', 'match cut', 'whip pan', 'zoom transition', 'light leak']

/** rasio default dari platform proyek */
export function defaultAspect(p: Project): Aspect {
  if (p.platforms.some((x) => x === 'yt-shorts' || x === 'tiktok' || x === 'ig-reels')) return '9:16'
  if (p.platforms.includes('ig-feed')) return '4:5'
  return '16:9'
}

export function visualSettingsOf(p: Project): VisualSettings {
  return p.visual ?? { style: 'sinematik', aspect: defaultAspect(p), clipSec: 8 }
}

/** storyboard terstruktur dipakai untuk konten video */
export const isVisualProject = (p: Project) => ['short-video', 'long-video', 'ad'].includes(p.contentType)
