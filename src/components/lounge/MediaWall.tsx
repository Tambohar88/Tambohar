import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { COLORS } from '../../config/layout'
import { LOUNGE } from '../../config/lounge'
import { notify, studio, useStudio } from '../../state/store'
import { B, C, GEO, MAT } from '../furniture/kit'
import { MergeStatic } from '../furniture/MergeStatic'
import { getFeed } from '../furniture/screens'
import { FloatingLabel } from '../FloatingLabel'
import { SelectionPad, useSelectable } from '../interaction/useSelectable'
import { LIGHT_MAT, cycleLight } from './lights'

/** TV 85″ dengan animasi nyala/mati + game NEO DRIFT. Klik = on/off. */
function Television() {
  const { hovered, selected, handlers } = useSelectable('tv', () => {
    const on = !studio.get().tvOn
    studio.set({ tvOn: on })
    notify(on ? 'TV 85″ menyala · NEO DRIFT' : 'TV 85″ dimatikan')
  })
  const { tv, mediaWall: mw } = LOUNGE
  const screen = useMemo(() => new THREE.MeshBasicMaterial({ map: getFeed('game'), toneMapped: false, color: '#000' }), [])
  const standby = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff2a4a', toneMapped: false }), [])
  const power = useRef(0)
  const flash = useRef(0)
  const was = useRef(true)
  const line = useRef<THREE.Mesh>(null)
  const tvOn = useStudio((s) => s.tvOn)

  useFrame((_, dt) => {
    const on = studio.get().tvOn
    if (on && !was.current) flash.current = 1
    was.current = on
    power.current = THREE.MathUtils.damp(power.current, on ? 1 : 0, on ? 3 : 9, dt)
    flash.current = Math.max(0, flash.current - dt * 2.2)
    const k = power.current
    screen.color.setScalar(k * (1 + flash.current * 1.5) * (hovered ? 1.12 : 1))
    standby.color.set(on ? '#29ff9a' : '#ff2a4a').multiplyScalar(on ? 1.6 : 2.4)
    // efek "CRT off": garis horizontal saat mematikan
    if (line.current) {
      line.current.visible = !on && k > 0.02
      line.current.scale.set(tv.width * k, 0.01 + 0.02 * k, 1)
    }
  })

  // dipasang di depan panel akustik (tidak menembus dinding)
  const x = mw.x + mw.thickness / 2 + 0.076
  return (
    <group position={[x, tv.centerY, mw.z]} rotation={[0, Math.PI / 2, 0]} {...handlers}>
      <B p={[0, 0, -0.02]} s={[tv.width + 0.03, tv.height + 0.03, 0.035]} m={MAT.bezel} shadow />
      <B p={[0, 0, -0.045]} s={[tv.width * 0.5, tv.height * 0.5, 0.03]} m={MAT.carbon} />
      <mesh scale={[tv.width, tv.height, 1]} material={screen} position={[0, 0, -0.0015]}>
        <planeGeometry />
      </mesh>
      <mesh ref={line} position={[0, 0, 0.001]}>
        <planeGeometry />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <B p={[tv.width / 2 - 0.05, -tv.height / 2 - 0.012, -0.01]} s={[0.012, 0.006, 0.006]} m={standby} />
      {/* bar logo bawah */}
      <B p={[0, -tv.height / 2 - 0.012, -0.012]} s={[0.12, 0.008, 0.004]} m={MAT.metal} />
      <FloatingLabel text={'TV 85″ · ' + (tvOn ? 'ON' : 'OFF')} color={COLORS.cyan} position={[0, tv.height / 2 + 0.35, 0.2]} visible={hovered || selected} />
    </group>
  )
}

/** Konsol game original "NEO CORE X": menara putih dengan sirip hitam & cincin cahaya. */
function Console() {
  const { handlers } = useSelectable('tv')
  const ring = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  useFrame(({ clock }) => {
    const on = studio.get().tvOn
    const pulse = 0.75 + 0.25 * Math.sin(clock.elapsedTime * 2.5)
    ring.color.set(on ? COLORS.cyan : '#3a3f55').multiplyScalar(on ? 2.2 * pulse : 1)
  })
  const { mediaTable: t } = LOUNGE
  return (
    <group position={[t.x + 0.02, t.height, t.z - 0.62]} {...handlers}>
      {/* dock */}
      <B p={[0, 0.008, 0]} s={[0.16, 0.016, 0.3]} m={MAT.carbon} />
      {/* dua panel putih mengapit sirip hitam */}
      <B p={[0.035, 0.18, 0]} s={[0.05, 0.34, 0.28]} m={MAT.leatherWhite} shadow />
      <B p={[-0.035, 0.18, 0]} s={[0.05, 0.34, 0.28]} m={MAT.leatherWhite} shadow />
      <B p={[0, 0.18, 0]} s={[0.02, 0.33, 0.27]} m={MAT.carbon} />
      {/* cincin cahaya di sisi depan (menghadap sofa / +X) */}
      <mesh geometry={GEO.fan} material={ring} position={[0.061, 0.24, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.07} />
      <B p={[0.061, 0.08, 0]} s={[0.002, 0.004, 0.18]} m={ring} />
      {/* ventilasi atas */}
      {[-0.08, -0.04, 0, 0.04, 0.08].map((z) => (
        <B key={z} p={[0, 0.352, z]} s={[0.1, 0.004, 0.012]} m={MAT.darkMetal} />
      ))}
    </group>
  )
}

/** Speaker menara dengan woofer yang berdenyut saat TV menyala. */
function Speaker({ x, z }: { x: number; z: number }) {
  const { handlers } = useSelectable('lounge-light', cycleLight('lounge'))
  const woofers = useRef<THREE.Group>(null)
  const { speaker: s } = LOUNGE
  useFrame(({ clock }) => {
    if (!woofers.current) return
    const on = studio.get().tvOn
    const t = clock.elapsedTime
    const beat = on ? 1 + Math.max(0, Math.sin(t * 8.4)) * 0.06 : 1
    woofers.current.children.forEach((w, i) => w.scale.set(beat, 1, beat * (i ? 1 : 1)))
  })
  return (
    <group position={[x, 0, z]} {...handlers}>
      <MergeStatic>
        <B p={[0, 0.03, 0]} s={[s.d + 0.04, 0.02, s.w + 0.04]} m={MAT.darkMetal} />
        {[-1, 1].map((sx) => [-1, 1].map((sz) => <C key={`${sx}${sz}`} p={[sx * 0.13, 0.01, sz * 0.12]} s={[0.025, 0.02, 0.025]} m={MAT.chrome} lowPoly />))}
        <B p={[0, 0.04 + s.h / 2, 0]} s={[s.d, s.h, s.w]} m={MAT.carbon} shadow />
        <B p={[s.d / 2 + 0.002, 0.04 + s.h / 2, 0]} s={[0.004, s.h - 0.04, s.w - 0.04]} m={MAT.fabricDark} />
        {/* tweeter */}
        <C p={[s.d / 2 + 0.006, 0.95, 0]} s={[0.05, 0.01, 0.05]} r={[0, 0, Math.PI / 2]} m={MAT.chrome} />
      </MergeStatic>
      <group ref={woofers} userData={{ dynamic: true }}>
        {[0.42, 0.7].map((y) => (
          <group key={y} position={[s.d / 2 + 0.006, y, 0]} rotation={[0, 0, Math.PI / 2]}>
            <C s={[0.18, 0.012, 0.18]} m={MAT.darkMetal} />
            <C p={[0, 0.008, 0]} s={[0.06, 0.012, 0.06]} m={MAT.metal} />
          </group>
        ))}
      </group>
      {[0.42, 0.7].map((y) => (
        <mesh key={'r' + y} geometry={GEO.fan} material={LIGHT_MAT.loungeB} position={[s.d / 2 + 0.008, y, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.1} />
      ))}
      <B p={[s.d / 2 - 0.01, 0.04 + s.h + 0.004, 0]} s={[0.02, 0.006, s.w]} m={LIGHT_MAT.loungeA} />
    </group>
  )
}

/**
 * Dinding media berdiri bebas (di depan jendela kiri) + TV 85″, meja media,
 * konsol, dan 2 speaker. Bar LED di sisi dinding = lampu RGB yang bisa diganti warnanya.
 */
export function MediaWall() {
  const { mediaWall: mw, mediaTable: t, tv } = LOUNGE
  const light = useSelectable('lounge-light', cycleLight('lounge'))
  return (
    // seluruh dinding media & meja = tombol lampu lounge (TV, konsol, speaker punya aksi sendiri)
    <group name="media-wall" {...light.handlers}>
      <MergeStatic>
        {/* panel dinding gelap + bingkai putih + kaki */}
        <B p={[mw.x, mw.height / 2 + 0.03, mw.z]} s={[mw.thickness, mw.height - 0.02, mw.width]} m={MAT.deskDark} shadow />
        <B p={[mw.x, mw.height + 0.03, mw.z]} s={[mw.thickness + 0.02, 0.03, mw.width + 0.02]} m={MAT.leatherWhite} />
        {[-1, 1].map((s) => (
          <B key={s} p={[mw.x, 0.015, mw.z + s * (mw.width / 2 - 0.25)]} s={[0.5, 0.03, 0.12]} m={MAT.darkMetal} />
        ))}
        {/* panel akustik bergaris di belakang TV */}
        {Array.from({ length: 9 }, (_, i) => (
          <B key={'sl' + i} p={[mw.x + mw.thickness / 2 + 0.008, mw.height / 2 + 0.03, mw.z - mw.width / 2 + 0.2 + i * 0.25]} s={[0.016, mw.height - 0.3, 0.05]} m={MAT.carbon} />
        ))}

        {/* ===== meja media ===== */}
        <B p={[t.x, t.height - 0.02, t.z]} s={[t.depth, 0.04, t.width]} m={MAT.deskTop} shadow />
        <B p={[t.x, (t.height - 0.04) / 2 + 0.04, t.z]} s={[t.depth - 0.02, t.height - 0.08, t.width - 0.02]} m={MAT.deskDark} shadow />
        {[-1, 0, 1].map((k) => (
          <B key={'dr' + k} p={[t.x + t.depth / 2 - 0.005, 0.24, t.z + k * 0.62]} s={[0.006, 0.26, 0.58]} m={MAT.carbon} />
        ))}
        {[-1, 1].map((s) => (
          <B key={'lg' + s} p={[t.x, 0.02, t.z + s * (t.width / 2 - 0.1)]} s={[t.depth - 0.06, 0.04, 0.05]} m={MAT.chrome} />
        ))}
        {/* soundbar */}
        <B p={[t.x + 0.04, t.height + 0.035, t.z + 0.2]} s={[0.09, 0.07, 1.0]} m={MAT.carbon} />
      </MergeStatic>

      {/* RGB: strip bawah meja media, bar vertikal kiri-kanan dinding, glow di belakang TV */}
      <B p={[t.x + t.depth / 2 - 0.02, 0.03, t.z]} s={[0.01, 0.01, t.width - 0.1]} m={LIGHT_MAT.loungeA} />
      <B p={[t.x + 0.05, t.height + 0.071, t.z + 0.2]} s={[0.004, 0.004, 0.9]} m={LIGHT_MAT.loungeB} />
      <group>
        {[-1, 1].map((s) => (
          <B key={s} p={[mw.x + mw.thickness / 2 + 0.01, mw.height / 2 + 0.03, mw.z + s * (mw.width / 2 - 0.03)]} s={[0.02, mw.height - 0.1, 0.03]} m={s < 0 ? LIGHT_MAT.loungeA : LIGHT_MAT.loungeB} />
        ))}
        <B p={[mw.x + mw.thickness / 2 + 0.01, mw.height - 0.04, mw.z]} s={[0.02, 0.02, mw.width - 0.06]} m={LIGHT_MAT.loungeA} />
      </group>
      <mesh position={[mw.x + mw.thickness / 2 + 0.017, tv.centerY, mw.z]} rotation={[0, Math.PI / 2, 0]} material={LIGHT_MAT.loungeGlow} scale={[tv.width + 0.5, tv.height + 0.4, 1]} geometry={GEO.plane} />

      <SelectionPad w={0.8} d={mw.width + 0.8} position={[mw.x + 0.35, 0.012, mw.z]} color={COLORS.cyan} hovered={light.hovered} selected={light.selected} />

      <Television />
      <Console />
      {LOUNGE.speakers.map((sp, i) => (
        <Speaker key={i} x={sp.x} z={sp.z} />
      ))}
    </group>
  )
}
