import { useEffect, useState } from 'react'
import { useStudio } from '../../state/store'

/** Notifikasi singkat hasil setiap interaksi (STEP 5, dipindah ke file sendiri di STEP 6). */
export function Toast() {
  const toast = useStudio((s) => s.toast)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!toast) return
    setShow(true)
    const t = window.setTimeout(() => setShow(false), 1900)
    return () => window.clearTimeout(t)
  }, [toast])
  if (!toast) return null
  return (
    <div className={'toast' + (show ? ' show' : '')} role="status" key={toast.at}>
      {toast.text}
    </div>
  )
}
