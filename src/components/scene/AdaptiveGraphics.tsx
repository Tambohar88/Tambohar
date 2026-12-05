import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { IS_MOBILE, studio, useStudio, type GfxLevel } from '../../state/store'
import { feedConfig } from '../furniture/screens'

const LEVELS: GfxLevel[] = ['low', 'medium', 'high']
/** batas atas otomatis per perangkat: HP mulai & maksimal "medium" */
const AUTO_CAP: GfxLevel = IS_MOBILE ? 'medium' : 'high'

/** Pengaturan per tingkat grafis. */
export const GFX = {
  high: { dpr: 2, feed: 0.1 },
  medium: { dpr: 1.5, feed: 0.15 },
  low: { dpr: 1, feed: 0.25 },
} as const

/**
 * STEP 6: adaptive graphics.
 * Mode "Auto": PerformanceMonitor (drei) memantau FPS → turunkan tingkat saat berat, naikkan lagi saat lancar
 * (dibatasi AUTO_CAP). Mode manual: tingkat dikunci pengguna.
 * Tingkat menentukan: resolusi (DPR), bayangan, bloom/MSAA, pantulan lantai, jumlah partikel, frekuensi update layar.
 */
export function AdaptiveGraphics() {
  const setDpr = useThree((s) => s.setDpr)
  const quality = useStudio((s) => s.quality)
  const gfx = useStudio((s) => s.gfx)
  const frames = useRef({ n: 0, t: 0 })

  // mode manual → kunci tingkat
  useEffect(() => {
    if (quality !== 'auto') studio.set({ gfx: quality })
    else studio.set({ gfx: AUTO_CAP })
  }, [quality])

  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, GFX[gfx].dpr))
    feedConfig.interval = GFX[gfx].feed
  }, [gfx, setDpr])

  // pengukur FPS untuk panel pengaturan
  useFrame((_, dt) => {
    const f = frames.current
    f.n++
    f.t += dt
    if (f.t >= 1) {
      const fps = Math.round(f.n / f.t)
      f.n = 0
      f.t = 0
      if (Math.abs(fps - studio.get().fps) >= 2) studio.set({ fps })
    }
  })

  const step = (d: number) => {
    const s = studio.get()
    if (s.quality !== 'auto') return
    const i = Math.max(0, Math.min(LEVELS.indexOf(AUTO_CAP), LEVELS.indexOf(s.gfx) + d))
    if (LEVELS[i] !== s.gfx) studio.set({ gfx: LEVELS[i] })
  }

  return <PerformanceMonitor ms={500} iterations={8} bounds={() => (IS_MOBILE ? [40, 58] : [45, 58])} flipflops={4} onDecline={() => step(-1)} onIncline={() => step(1)} />
}
