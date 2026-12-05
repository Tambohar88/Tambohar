import { useCallback, useEffect, useState } from 'react'

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> }
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }

/**
 * Fullscreen API asli bila tersedia (desktop, Android, iPad).
 * iPhone Safari tidak mendukung fullscreen elemen → fallback "mode imersif" (UI disembunyikan, kanvas penuh).
 */
export function useFullscreen() {
  const doc = document as FsDoc
  const [native, setNative] = useState(false)
  const [immersive, setImmersive] = useState(false)

  useEffect(() => {
    const onChange = () => {
      const on = !!(doc.fullscreenElement || doc.webkitFullscreenElement)
      setNative(on)
      if (!on) setImmersive(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [doc])

  useEffect(() => {
    document.body.classList.toggle('immersive', immersive)
  }, [immersive])

  const toggle = useCallback(async () => {
    const el = document.documentElement as FsEl
    const active = !!(doc.fullscreenElement || doc.webkitFullscreenElement)
    try {
      if (active) {
        if (doc.exitFullscreen) await doc.exitFullscreen()
        else await doc.webkitExitFullscreen?.()
        setImmersive(false)
        return
      }
      if (el.requestFullscreen) {
        await el.requestFullscreen()
        setImmersive(true)
        return
      }
      if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen()
        setImmersive(true)
        return
      }
    } catch {
      /* jatuh ke fallback */
    }
    setImmersive((v) => !v)
  }, [doc])

  return { isFullscreen: native || immersive, toggle }
}
