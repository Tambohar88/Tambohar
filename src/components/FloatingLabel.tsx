import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makeLabelTexture } from './textures'

/** Label sprite berukuran tetap di layar (kamera ortografis), muncul/hilang halus. */
export function FloatingLabel({
  text,
  color,
  position,
  visible,
  px = 22,
}: {
  text: string
  color: string
  position: [number, number, number]
  visible: boolean
  px?: number
}) {
  const { tex, aspect } = useMemo(() => makeLabelTexture(text, color), [text, color])
  const ref = useRef<THREE.Sprite>(null)
  const mat = useRef<THREE.SpriteMaterial>(null)
  useFrame(({ camera, size }, dt) => {
    const sp = ref.current
    if (!sp || !mat.current) return
    const o = THREE.MathUtils.damp(mat.current.opacity, visible ? 1 : 0, 10, dt)
    mat.current.opacity = o
    sp.visible = o > 0.02
    const h = ((size.width < 640 ? px * 0.8 : px) / (camera as THREE.OrthographicCamera).zoom) * (0.9 + 0.1 * o)
    sp.scale.set(h * aspect, h, 1)
  })
  return (
    <sprite ref={ref} position={position} renderOrder={11} onUpdate={(o) => o.layers.set(1)}>
      <spriteMaterial ref={mat} map={tex} depthTest={false} depthWrite={false} toneMapped={false} transparent opacity={0} />
    </sprite>
  )
}
