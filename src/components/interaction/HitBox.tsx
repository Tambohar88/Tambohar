import { useMemo } from 'react'
import * as THREE from 'three'
import { FloatingLabel } from '../FloatingLabel'
import { useSelectable } from './useSelectable'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const EDGES = new THREE.EdgesGeometry(BOX)
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false })

/**
 * STEP 5: area klik tak terlihat untuk bagian objek yang sudah digabung (MergeStatic),
 * mis. monitor atau kursi di dalam workstation. Hover → garis tepi neon + label.
 * `select`: id panel info yang dibuka (default = id). `onActivate`: aksi nyata (ON/OFF, dll).
 */
export function HitBox({
  id,
  size,
  position,
  rotation,
  color = '#38e1ff',
  label,
  onActivate,
  select,
}: {
  id: string
  size: [number, number, number]
  position: [number, number, number]
  rotation?: [number, number, number]
  color?: string
  label?: string
  onActivate?: () => void
  select?: string | null
}) {
  const { hovered, handlers } = useSelectable(id, onActivate, select)
  const line = useMemo(() => new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.9 }), [color])
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={BOX} material={HIDDEN} scale={size} {...handlers} name={'hit-' + id} />
      <lineSegments geometry={EDGES} material={line} scale={size} visible={hovered} raycast={() => null} />
      {label && <FloatingLabel text={label} color={color} position={[0, size[1] / 2 + 0.14, 0]} visible={hovered} px={18} />}
    </group>
  )
}
