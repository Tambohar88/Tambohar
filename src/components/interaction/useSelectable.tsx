import { useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { studio, useStudio } from '../../state/store'

/**
 * Hover + klik standar untuk objek interaktif STEP 3.
 * Klik memilih objek (panel info terbuka) dan menjalankan `onActivate` (mis. TV on/off).
 */
/**
 * Sentuhan (iOS/Android): kamera bisa sedikit bergerak (damping/auto-rotate) antara
 * pointerup dan click, sehingga raycast "click" meleset dari objek kecil yang bergerak.
 * Maka untuk pointer sentuh, pemilihan dilakukan pada pointerup bila jari hampir tidak
 * bergeser; click yang menyusul untuk objek yang sama diabaikan agar aksi tidak dobel.
 */
const touchDown = { id: '', x: 0, y: 0, t: 0 }
let touchHandled = { id: '', t: 0 }
/** true bila sebuah tap sentuh baru saja memilih objek → click susulan harus diabaikan. */
export const touchJustHandled = () => performance.now() - touchHandled.t < 800

export function useSelectable(id: string, onActivate?: () => void, select?: string | null) {
  const hovered = useStudio((s) => s.hoveredItem === id)
  const selected = useStudio((s) => s.selected === id)
  const [pointer, setPointer] = useState(false)
  useCursor(pointer)
  const activate = () => {
    // select === null → hanya aksi (tanpa membuka panel); undefined → panel milik id ini
    if (select !== null) studio.set({ selected: select ?? id })
    onActivate?.()
  }
  const handlers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (e.pointerType !== 'touch') return
      e.stopPropagation()
      Object.assign(touchDown, { id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, t: performance.now() })
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (e.pointerType !== 'touch' || touchDown.id !== id) return
      e.stopPropagation()
      const moved = Math.hypot(e.nativeEvent.clientX - touchDown.x, e.nativeEvent.clientY - touchDown.y)
      const quick = performance.now() - touchDown.t < 600
      touchDown.id = ''
      if (moved > 12 || !quick) return
      touchHandled = { id, t: performance.now() }
      activate()
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      setPointer(true)
      if (studio.get().hoveredItem !== id) studio.set({ hoveredItem: id })
    },
    onPointerOut: () => {
      setPointer(false)
      if (studio.get().hoveredItem === id) studio.set({ hoveredItem: null })
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (touchJustHandled()) return // sudah ditangani oleh tap sentuh
      activate()
    },
  }
  return { hovered, selected, handlers }
}

/** Sorotan lantai persegi yang muncul halus saat hover / dipilih. */
export function SelectionPad({
  w,
  d,
  color,
  hovered,
  selected,
  position = [0, 0.012, 0],
  round,
}: {
  w: number
  d: number
  color: string
  hovered: boolean
  selected: boolean
  position?: [number, number, number]
  round?: boolean
}) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((_, dt) => {
    if (mat.current) mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, selected ? 0.3 : hovered ? 0.18 : 0, 8, dt)
  })
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      {round ? <circleGeometry args={[w / 2, 40]} /> : <planeGeometry args={[w, d]} />}
      <meshBasicMaterial ref={mat} color={color} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
