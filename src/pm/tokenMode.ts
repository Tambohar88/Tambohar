import { useSyncExternalStore } from 'react'

/**
 * Mode hemat token: perintah yang disalin ke chat Claude menyuruh Claude memakai alur singkat
 * (docs/HEMAT_TOKEN.md + tools/production/hemat.py) – tanpa membaca protokol panjang, tanpa
 * menampilkan isi dokumen, tanpa melihat bingkai, dan riset web dibatasi. Bawaan: AKTIF.
 */
const KEY = 'neo-hemat-token'
export const HEMAT_URL = 'https://github.com/Tambohar88/Tambohar/blob/main/docs/HEMAT_TOKEN.md'
const subs = new Set<() => void>()
let on = (() => {
  try {
    return localStorage.getItem(KEY) !== '0'
  } catch {
    return true
  }
})()

export const isHemat = () => on
export function setHemat(v: boolean) {
  on = v
  try {
    localStorage.setItem(KEY, v ? '1' : '0')
  } catch {
    /* abaikan */
  }
  subs.forEach((f) => f())
}
export const useHemat = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    isHemat,
    isHemat,
  )

/** awalan perintah hemat */
export const HEMAT_PREFIX = 'MODE HEMAT TOKEN – '
export const hematTail = () => `Ikuti HANYA ${HEMAT_URL}: jangan baca file lain, jangan tampilkan isi dokumen, laporan 1 baris.`
