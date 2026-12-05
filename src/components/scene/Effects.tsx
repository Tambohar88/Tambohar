import { useStudio } from '../../state/store'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'

/** Glow neon khas anime-cyberpunk. */
export function Effects() {
  // STEP 6: tingkat grafis → MSAA & kualitas bloom (low: bloom setengah resolusi, tanpa MSAA)
  const gfx = useStudio((s) => s.gfx)
  return (
    <EffectComposer multisampling={gfx === 'high' ? 4 : 0} resolutionScale={gfx === 'low' ? 0.75 : 1}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.85}
        luminanceSmoothing={0.2}
        intensity={gfx === 'high' ? 1.1 : 0.85}
        radius={0.7}
        levels={gfx === 'low' ? 5 : 8}
        resolutionScale={gfx === 'low' ? 0.5 : 1}
      />
      <Vignette eskil={false} offset={0.25} darkness={0.65} />
    </EffectComposer>
  )
}
