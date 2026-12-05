import { B, C, MAT, S } from './kit'
import type * as THREE from 'three'

function StarBase({ radius = 0.3, legMat = MAT.darkMetal }: { radius?: number; legMat?: THREE.Material }) {
  return (
    <group>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation={[0, a, 0]}>
            <B p={[0, 0.07, radius / 2]} s={[0.045, 0.035, radius]} m={legMat} />
            <S p={[0, 0.028, radius - 0.02]} s={[0.05, 0.05, 0.05]} m={MAT.carbon} />
          </group>
        )
      })}
      <C p={[0, 0.08, 0]} s={[0.09, 0.05, 0.09]} m={legMat} />
    </group>
  )
}

/**
 * Kursi gaming ergonomis: sandaran tinggi bersayap, bantal kepala, armrest 4D,
 * aksen warna. Titik asal = lantai, pengguna menghadap -Z (sandaran di +Z).
 */
export function GamingChair({ accent }: { accent: THREE.Material }) {
  return (
    <group>
      <StarBase radius={0.3} />
      <C p={[0, 0.27, 0]} s={[0.05, 0.36, 0.05]} m={MAT.metal} />
      <B p={[0, 0.44, 0]} s={[0.3, 0.04, 0.3]} m={MAT.darkMetal} />
      {/* dudukan + bolster */}
      <B p={[0, 0.5, 0]} s={[0.46, 0.09, 0.48]} m={MAT.leatherBlack} shadow />
      {[-1, 1].map((sx) => (
        <B key={sx} p={[sx * 0.215, 0.53, 0]} s={[0.06, 0.09, 0.48]} m={accent} />
      ))}
      {/* sandaran (agak rebah ke belakang) */}
      <group position={[0, 0.54, 0.22]} rotation={[0.13, 0, 0]}>
        <B p={[0, 0.42, 0]} s={[0.44, 0.84, 0.09]} m={MAT.leatherBlack} shadow />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <B p={[sx * 0.2, 0.36, -0.035]} s={[0.07, 0.68, 0.06]} m={MAT.leatherBlack} />
            <B p={[sx * 0.12, 0.42, -0.047]} s={[0.035, 0.7, 0.006]} m={accent} />
          </group>
        ))}
        {/* bantal kepala & lumbar */}
        <B p={[0, 0.72, -0.07]} s={[0.22, 0.1, 0.06]} m={MAT.leatherWhite} />
        <B p={[0, 0.2, -0.07]} s={[0.26, 0.1, 0.05]} m={MAT.leatherWhite} />
        {/* strip neon belakang */}
        <B p={[0, 0.42, 0.048]} s={[0.02, 0.6, 0.004]} m={MAT.rgbA} />
      </group>
      {/* armrest */}
      {[-1, 1].map((sx) => (
        <group key={'a' + sx}>
          <B p={[sx * 0.27, 0.6, 0.04]} s={[0.035, 0.22, 0.04]} m={MAT.darkMetal} />
          <B p={[sx * 0.27, 0.72, 0.0]} s={[0.07, 0.03, 0.24]} m={MAT.leatherBlack} />
        </group>
      ))}
    </group>
  )
}

/** Kursi eksekutif futuristik putih–hitam dengan rangka neon. Asal = lantai, menghadap -Z. */
export function ExecutiveChair() {
  return (
    <group>
      <StarBase radius={0.36} legMat={MAT.metal} />
      <C p={[0, 0.28, 0]} s={[0.06, 0.38, 0.06]} m={MAT.metal} />
      <C p={[0, 0.47, 0]} s={[0.36, 0.04, 0.36]} m={MAT.darkMetal} />
      <B p={[0, 0.54, 0]} s={[0.58, 0.11, 0.56]} m={MAT.leatherWhite} shadow />
      <B p={[0, 0.49, 0]} s={[0.6, 0.012, 0.58]} m={MAT.neonCyan} />
      <group position={[0, 0.6, 0.26]} rotation={[0.16, 0, 0]}>
        {/* cangkang sandaran gelap + bantalan putih */}
        <B p={[0, 0.5, 0.03]} s={[0.6, 1.02, 0.07]} m={MAT.carbon} shadow />
        <B p={[0, 0.48, -0.02]} s={[0.5, 0.92, 0.06]} m={MAT.leatherWhite} />
        {[-1, 1].map((sx) => (
          <B key={sx} p={[sx * 0.3, 0.5, 0.03]} s={[0.012, 1.0, 0.075]} m={MAT.neonCyan} />
        ))}
        <B p={[0, 1.01, 0.03]} s={[0.6, 0.012, 0.075]} m={MAT.neonPurple} />
        <B p={[0, 0.86, -0.06]} s={[0.3, 0.12, 0.05]} m={MAT.leatherBlack} />
      </group>
      {[-1, 1].map((sx) => (
        <group key={'a' + sx}>
          <B p={[sx * 0.33, 0.66, 0.05]} s={[0.04, 0.2, 0.04]} m={MAT.metal} />
          <B p={[sx * 0.33, 0.77, -0.02]} s={[0.08, 0.035, 0.34]} m={MAT.carbon} />
          <B p={[sx * 0.33, 0.79, -0.02]} s={[0.084, 0.004, 0.3]} m={MAT.neonBlue} />
        </group>
      ))}
    </group>
  )
}
