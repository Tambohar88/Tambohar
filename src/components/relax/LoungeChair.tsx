import { B, C, MAT } from '../furniture/kit'
import type * as THREE from 'three'

/**
 * Kursi santai (armchair) kain krem + kaki kayu, sandaran rebah.
 * Titik asal = lantai, bagian depan menghadap +Z. Ukuran ±0,78 × 0,82 × 0,86 m.
 */
export function LoungeChair({ pillow }: { pillow: THREE.Material }) {
  return (
    <group>
      {/* kaki kayu miring */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <C key={`${sx}${sz}`} p={[sx * 0.3, 0.13, sz * 0.27]} s={[0.04, 0.26, 0.04]} r={[sz * 0.12, 0, -sx * 0.12]} m={MAT.wood} lowPoly />
        )),
      )}
      {/* rangka & dudukan */}
      <B p={[0, 0.3, 0]} s={[0.7, 0.1, 0.66]} m={MAT.wood} shadow />
      <B p={[0, 0.41, 0.03]} s={[0.62, 0.13, 0.6]} m={MAT.fabricCream} shadow />
      {/* sandaran rebah */}
      <group position={[0, 0.42, -0.3]} rotation={[-0.28, 0, 0]}>
        <B p={[0, 0.3, 0]} s={[0.68, 0.62, 0.12]} m={MAT.fabricCream} shadow />
        <B p={[0, 0.3, 0.07]} s={[0.56, 0.5, 0.06]} m={MAT.fabricCream} />
      </group>
      {/* sandaran tangan kayu */}
      {[-1, 1].map((sx) => (
        <group key={'a' + sx}>
          <B p={[sx * 0.36, 0.45, 0.0]} s={[0.07, 0.2, 0.6]} m={MAT.fabricCream} />
          <B p={[sx * 0.36, 0.565, 0.02]} s={[0.08, 0.03, 0.66]} m={MAT.woodLight} />
        </group>
      ))}
      {/* bantal aksen */}
      <B p={[0.12, 0.58, -0.14]} s={[0.34, 0.3, 0.1]} r={[-0.3, -0.25, 0.08]} m={pillow} />
    </group>
  )
}
