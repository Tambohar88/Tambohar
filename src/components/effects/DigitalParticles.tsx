import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDING } from '../../config/layout'
import { CONTROL_DESK } from '../../config/workstations'
import { seeded } from '../textures'
import { useStudio } from '../../state/store'


/**
 * STEP 5: partikel data digital – titik cahaya biru/ungu/cyan yang naik perlahan
 * di seluruh studio, lebih padat di sekitar hologram AI Core & stasiun robot.
 * Satu draw call (THREE.Points + shader), animasi sepenuhnya di GPU.
 */
const COUNT = { high: 700, medium: 380, low: 160 } as const

export function DigitalParticles() {
  // STEP 6: jumlah partikel mengikuti tingkat grafis; bisa dimatikan di pengaturan
  const enabled = useStudio((s) => s.particles)
  const count = COUNT[useStudio((s) => s.gfx)]
  const dpr = useThree((s) => s.viewport.dpr)
  const { geo, mat } = useMemo(() => {
    const rnd = seeded(5)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 2)
    const col = new Float32Array(count * 3)
    const palette = ['#38e1ff', '#1f8bff', '#a43cff', '#ff3cf0', '#e9edf7'].map((c) => new THREE.Color(c))
    const hx = BUILDING.width / 2 - 0.4
    const hz = BUILDING.depth / 2 - 0.4
    const hubs: [number, number, number][] = [
      [CONTROL_DESK.hologram[0], CONTROL_DESK.hologram[2], 1.1], // hologram AI Core
      [6.0, -4.3, 1.4], // stasiun robot
      [-6, -3.5, 1.8], // workspace
    ]
    for (let i = 0; i < count; i++) {
      let x: number, z: number
      const r = rnd()
      if (r < 0.45) {
        const h = hubs[Math.floor(rnd() * hubs.length)]
        const a = rnd() * Math.PI * 2
        const d = Math.sqrt(rnd()) * h[2]
        x = h[0] + Math.cos(a) * d
        z = h[1] + Math.sin(a) * d
      } else {
        x = (rnd() * 2 - 1) * hx
        z = (rnd() * 2 - 1) * hz
      }
      pos.set([THREE.MathUtils.clamp(x, -hx, hx), rnd() * 3.6, THREE.MathUtils.clamp(z, -hz, hz)], i * 3)
      seed.set([rnd(), 0.08 + rnd() * 0.22], i * 2)
      const c = palette[Math.floor(rnd() * (r < 0.45 ? 3 : palette.length))]
      col.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 12)
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uZoom: { value: 30 }, uDpr: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec2 aSeed; attribute vec3 aColor;
        uniform float uTime, uZoom, uDpr;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec3 p = position;
          float life = fract(aSeed.x + uTime * aSeed.y * 0.12);
          p.y = mod(position.y + uTime * aSeed.y, 3.7) + 0.05;
          p.x += sin(uTime * 0.6 + aSeed.x * 40.0) * 0.08;
          p.z += cos(uTime * 0.5 + aSeed.x * 31.0) * 0.08;
          float fade = smoothstep(0.05, 0.5, p.y) * (1.0 - smoothstep(3.0, 3.7, p.y));
          float flicker = 0.55 + 0.45 * step(0.25, fract(aSeed.x * 13.0 + uTime * (0.6 + aSeed.y * 3.0)));
          vAlpha = fade * flicker;
          vColor = aColor * 2.2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(0.035 * uZoom * uDpr * (0.6 + aSeed.y * 2.0), 1.5, 14.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          // kotak kecil bercahaya (piksel digital) dengan inti terang
          float sq = 1.0 - smoothstep(0.32, 0.5, max(abs(d.x), abs(d.y)));
          float core = 1.0 - smoothstep(0.0, 0.25, length(d));
          float a = (sq * 0.55 + core * 0.6) * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * a, a);
        }`,
    })
    return { geo: g, mat: m }
  }, [count])

  useFrame(({ clock, camera }) => {
    if (!enabled) return
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uZoom.value = (camera as THREE.OrthographicCamera).zoom ?? 30
    mat.uniforms.uDpr.value = dpr
  })

  if (!enabled) return null
  return <points geometry={geo} material={mat} name="digital-particles" frustumCulled={false} renderOrder={5} raycast={() => null} />
}
