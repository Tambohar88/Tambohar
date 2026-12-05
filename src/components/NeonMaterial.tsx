/** Material emisif yang tidak di-tonemap → ditangkap efek Bloom sebagai cahaya neon. */
export function NeonMaterial({
  color,
  intensity = 2,
  opacity = 1,
}: {
  color: string
  intensity?: number
  opacity?: number
}) {
  return (
    <meshStandardMaterial
      color={color}
      emissive={color}
      emissiveIntensity={intensity}
      toneMapped={false}
      transparent={opacity < 1}
      opacity={opacity}
    />
  )
}
