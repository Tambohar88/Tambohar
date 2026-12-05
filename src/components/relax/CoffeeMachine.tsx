import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RELAX } from '../../config/lounge'
import { BREW_SECONDS, brewCoffee, finishCoffee, studio } from '../../state/store'
import { B, C, GEO, MAT } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { FloatingLabel } from '../FloatingLabel'
import { SelectionPad, useSelectable } from '../interaction/useSelectable'
import { LIGHT_MAT } from '../lounge/lights'

/**
 * Mesin espresso 3D di atas counter. Klik = mulai menyeduh:
 * layar progres, aliran kopi, cangkir terisi, uap naik, lalu status SIAP.
 */
function Machine() {
  const { hovered, selected, handlers } = useSelectable('coffee', () => brewCoffee())
  const fill = useRef<THREE.Mesh>(null)
  const stream = useRef<THREE.Mesh>(null)
  const bar = useRef<THREE.Mesh>(null)
  const steam = useRef<THREE.Group>(null)
  const screen = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const steamMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false }), [])
  const level = useRef(0)
  const steamK = useRef(0)

  useFrame(({ clock }, dt) => {
    const c = studio.get().coffee
    const t = clock.elapsedTime
    let progress = 0
    if (c.status === 'brewing') {
      progress = Math.min(1, (performance.now() - c.startedAt) / 1000 / BREW_SECONDS)
      if (progress >= 1) finishCoffee()
    } else if (c.status === 'ready') progress = 1
    level.current = THREE.MathUtils.damp(level.current, c.status === 'idle' ? 0 : progress, 6, dt)
    if (fill.current) {
      fill.current.visible = level.current > 0.02
      fill.current.scale.y = Math.max(0.001, level.current * 0.07)
      fill.current.position.y = 0.032 + (level.current * 0.07) / 2
    }
    if (stream.current) {
      stream.current.visible = c.status === 'brewing' && progress > 0.1 && progress < 0.95
      stream.current.scale.x = stream.current.scale.z = 0.004 + Math.sin(t * 40) * 0.001
    }
    if (bar.current) bar.current.scale.x = Math.max(0.001, progress * 0.1)
    screen.color.set(c.status === 'brewing' ? '#ffb36b' : c.status === 'ready' ? '#29ff9a' : '#38e1ff').multiplyScalar(1.8)
    // uap: bola transparan naik & memudar
    steamK.current = THREE.MathUtils.damp(steamK.current, c.status === 'idle' ? 0 : 1, 3, dt)
    if (steam.current) {
      steam.current.children.forEach((p, i) => {
        const ph = (t * 0.45 + i / steam.current!.children.length) % 1
        p.position.set(Math.sin(t * 2 + i) * 0.015, 0.11 + ph * 0.22, Math.cos(t * 1.7 + i) * 0.012)
        p.scale.setScalar(0.02 + ph * 0.05)
      })
      steamMat.opacity = 0.28 * steamK.current
    }
  })

  // origin = permukaan counter, bagian depan mesin menghadap +Z lokal (diputar PI → menghadap ruangan)
  return (
    <group {...handlers}>
      <MergeStatic>
        {/* badan */}
        <B p={[0, 0.2, -0.02]} s={[0.32, 0.4, 0.3]} m={MAT.chrome} shadow />
        <B p={[0, 0.2, 0.132]} s={[0.3, 0.38, 0.006]} m={MAT.carbon} />
        <B p={[0, 0.41, -0.02]} s={[0.33, 0.02, 0.31]} m={MAT.carbon} />
        {/* hopper biji kopi */}
        <C p={[0.08, 0.5, -0.08]} s={[0.12, 0.16, 0.12]} m={MAT.glass} />
        <C p={[0.08, 0.47, -0.08]} s={[0.11, 0.1, 0.11]} m={MAT.coffee} />
        <C p={[0.08, 0.585, -0.08]} s={[0.13, 0.02, 0.13]} m={MAT.carbon} />
        {/* cangkir di cup warmer */}
        <C p={[-0.08, 0.445, -0.06]} s={[0.07, 0.05, 0.07]} m={MAT.ceramic} />
        <C p={[-0.08, 0.445, 0.04]} s={[0.07, 0.05, 0.07]} m={MAT.ceramic} />
        {/* group head & portafilter */}
        <C p={[0, 0.25, 0.17]} s={[0.07, 0.05, 0.07]} m={MAT.chrome} />
        <B p={[0, 0.225, 0.26]} s={[0.025, 0.02, 0.14]} m={MAT.carbon} />
        {/* steam wand */}
        <C p={[0.13, 0.2, 0.17]} s={[0.012, 0.18, 0.012]} r={[0.2, 0, 0]} m={MAT.chrome} lowPoly />
        {/* tatakan tetes (drip tray) */}
        <B p={[0, 0.015, 0.17]} s={[0.26, 0.03, 0.12]} m={MAT.chrome} />
        <B p={[0, 0.031, 0.17]} s={[0.24, 0.003, 0.1]} m={MAT.darkMetal} />
        {/* cangkir saji */}
        <C p={[0, 0.072, 0.17]} s={[0.075, 0.08, 0.075]} m={MAT.ceramic} />
        <B p={[0.045, 0.075, 0.17]} s={[0.018, 0.04, 0.01]} m={MAT.ceramic} />
      </MergeStatic>
      {/* bagian bergerak */}
      <group userData={{ dynamic: true }}>
        <mesh ref={fill} geometry={GEO.cyl} material={MAT.coffee} position={[0, 0.04, 0.17]} scale={[0.066, 0.001, 0.066]} />
        <mesh ref={stream} geometry={GEO.cyl} material={MAT.coffee} position={[0, 0.17, 0.17]} scale={[0.004, 0.11, 0.004]} />
        <B p={[0, 0.33, 0.137]} s={[0.12, 0.06, 0.003]} m={screen} />
        <mesh ref={bar} geometry={GEO.box} material={MAT.neonWhite} position={[0, 0.315, 0.14]} scale={[0.001, 0.008, 0.002]} />
        <group ref={steam} position={[0, 0, 0.17]}>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} geometry={GEO.sphere} material={steamMat} />
          ))}
        </group>
      </group>
      {/* LED hangat di bawah mesin */}
      <B p={[0, 0.003, 0.13]} s={[0.3, 0.004, 0.006]} m={LIGHT_MAT.warm} />
      <SelectionPad w={0.6} d={0.6} position={[0, 0.004, 0.05]} color="#ffb36b" hovered={hovered} selected={selected} />
      <FloatingLabel text="Mesin Kopi" color="#ffb36b" position={[0, 0.85, 0]} visible={hovered || selected} />
    </group>
  )
}

/** Counter kopi (di bawah jendela depan) + mesin espresso + perlengkapan. */
export function CoffeeStation() {
  const c = RELAX.counter
  const top = c.height
  return (
    <group name="coffee-station">
      <MergeStatic>
        <B p={[c.x, top - 0.02, c.z]} s={[c.width, 0.04, c.depth]} m={MAT.deskTop} shadow />
        <B p={[c.x, (top - 0.04) / 2, c.z + 0.02]} s={[c.width - 0.04, top - 0.04, c.depth - 0.04]} m={MAT.wood} shadow />
        {[-1, 0, 1].map((k) => (
          <B key={k} p={[c.x + k * 0.52, (top - 0.04) / 2 + 0.03, c.z - c.depth / 2 + 0.003]} s={[0.5, top - 0.14, 0.006]} m={MAT.woodLight} />
        ))}
        {[-1, 0, 1].map((k) => (
          <B key={'h' + k} p={[c.x + k * 0.52, top - 0.12, c.z - c.depth / 2 - 0.01]} s={[0.16, 0.012, 0.012]} m={MAT.chrome} />
        ))}
        {/* toples biji kopi & mug */}
        <C p={[c.x + 0.25, top + 0.08, c.z + 0.05]} s={[0.1, 0.16, 0.1]} m={MAT.glass} />
        <C p={[c.x + 0.25, top + 0.06, c.z + 0.05]} s={[0.09, 0.11, 0.09]} m={MAT.coffee} />
        <C p={[c.x + 0.42, top + 0.045, c.z - 0.05]} s={[0.08, 0.09, 0.08]} m={MAT.fabricBlue} />
        <C p={[c.x + 0.52, top + 0.045, c.z + 0.04]} s={[0.08, 0.09, 0.08]} m={MAT.fabricPurple} />
      </MergeStatic>
      <B p={[c.x, 0.02, c.z - c.depth / 2 + 0.02]} s={[c.width - 0.06, 0.006, 0.006]} m={LIGHT_MAT.warm} />
      <group position={[RELAX.coffeeMachine.x, top, c.z]} rotation={[0, Math.PI, 0]}>
        <Machine />
      </group>
    </group>
  )
}
