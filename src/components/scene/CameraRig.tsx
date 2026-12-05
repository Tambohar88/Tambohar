import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, OrthographicCamera } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { BUILDING, CAMERA_DEFAULT, ZONES } from '../../config/layout'
import { cameraCommands, studio, useStudio } from '../../state/store'
import type { ZoneId } from '../../config/layout'

const MIN_ZOOM = 6
const MAX_ZOOM = 220
const LIM_X = BUILDING.width / 2 - 0.4
const LIM_Z = BUILDING.depth / 2 - 0.4
const CAM_DIST = Math.hypot(...CAMERA_DEFAULT.position.map((v, i) => v - CAMERA_DEFAULT.target[i]))

interface Anim {
  t: number
  dur: number
  fromPos: THREE.Vector3
  toPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  fromZoom: number
  toZoom: number
}

/**
 * STEP 6: area layar yang tertutup UI dashboard (header, sidebar/tab bar, panel detail/bottom sheet, toolbar).
 * Fokus kamera dipusatkan di area yang masih terlihat, bukan di tengah layar.
 */
function viewInsets(w: number, h: number) {
  const ins = { left: 0, right: 0, top: 0, bottom: 0 }
  if (document.body.classList.contains('immersive')) return ins
  const header = document.querySelector('.dash-header')?.getBoundingClientRect()
  if (header) ins.top = header.bottom + 8
  const side = document.querySelector('.dash-sidebar')?.getBoundingClientRect()
  const panelOpen = studio.get().selected !== null
  if (w <= 640) {
    if (side) ins.bottom = h - side.top + 8
    if (panelOpen) ins.bottom += h * 0.46
  } else {
    if (side) ins.left = side.right + 8
    if (panelOpen) ins.right = (w <= 1100 ? 340 : 360) + 24
    ins.bottom = 70
  }
  return ins
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)
const _dir = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3()
const _last = new THREE.Vector3()
const _vis = new THREE.Vector3()

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/**
 * Kamera isometrik (ortografis) + OrbitControls.
 * Gestur: 1 jari/klik kiri = putar, 2 jari/scroll = zoom, 2 jari geser/klik kanan = pan.
 */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const cam = useRef<THREE.OrthographicCamera>(null)
  const anim = useRef<Anim | null>(null)
  const tick = useRef(0)
  const touched = useRef(false)
  /** batas pandang hanya ditegakkan selama gestur pengguna (+ sisa damping), bukan saat animasi/tutup panel */
  const interacting = useRef(0)
  const autoRotate = useStudio((s) => s.autoRotate)
  const insets = useRef({ left: 0, right: 0, top: 0, bottom: 0 })
  const visCenter = useRef(new THREE.Vector3())
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__camDbg = { visCenter: visCenter.current, insets }
  const size = useThree((s) => s.size)

  /** zoom agar seluruh bangunan muat di layar */
  const fitZoom = () => Math.max(MIN_ZOOM, Math.min(size.width / (BUILDING.width * 1.25), size.height / (BUILDING.depth * 1.6)))

  const animateTo = (pos: THREE.Vector3, target: THREE.Vector3, zoom: number, dur = 0.9) => {
    const c = cam.current
    const ctl = controls.current
    if (!c || !ctl) return
    touched.current = true
    // hentikan sisa inersia (damping) putar/pan agar kamera tidak "melayang" setelah animasi
    ctl.enableDamping = false
    ctl.update()
    ctl.enableDamping = true
    anim.current = {
      t: 0,
      dur,
      fromPos: c.position.clone(),
      toPos: pos,
      fromTarget: ctl.target.clone(),
      toTarget: target,
      fromZoom: c.zoom,
      toZoom: THREE.MathUtils.clamp(zoom, MIN_ZOOM, MAX_ZOOM),
    }
  }

  const defaultPose = () => ({
    pos: new THREE.Vector3(...CAMERA_DEFAULT.position),
    target: new THREE.Vector3(...CAMERA_DEFAULT.target),
  })

  // zoom awal menyesuaikan ukuran layar (HP / desktop)
  useEffect(() => {
    if (cam.current) {
      // layer 1 = label/sprite UI: dilihat kamera utama, tidak ikut pantulan lantai
      cam.current.layers.enable(1)
      cam.current.zoom = fitZoom()
      cam.current.updateProjectionMatrix()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    cameraCommands.zoomIn = () => {
      const c = cam.current
      const ctl = controls.current
      if (c && ctl) animateTo(c.position.clone(), ctl.target.clone(), c.zoom * 1.35, 0.35)
    }
    cameraCommands.zoomOut = () => {
      const c = cam.current
      const ctl = controls.current
      if (c && ctl) animateTo(c.position.clone(), ctl.target.clone(), c.zoom / 1.35, 0.35)
    }
    cameraCommands.rotate = (deg) => {
      const c = cam.current
      const ctl = controls.current
      if (!c || !ctl) return
      const offset = c.position.clone().sub(ctl.target)
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg))
      animateTo(ctl.target.clone().add(offset), ctl.target.clone(), c.zoom, 0.6)
    }
    cameraCommands.reset = () => {
      // arah kamera default, dibingkai di area layar yang tidak tertutup UI (STEP 6)
      const { pos, target } = defaultPose()
      focusFramed(target, BUILDING.width, BUILDING.depth * 0.95, [1.25, 1.25], pos.sub(target))
    }
    /** arahkan kamera ke titik dunia agar tampil di tengah area layar yang tidak tertutup UI */
    const focusFramed = (target: THREE.Vector3, spanW: number, spanD: number, k: [number, number], dirOverride?: THREE.Vector3) => {
      const c = cam.current
      const ctl = controls.current
      if (!c || !ctl) return
      const ins = viewInsets(size.width, size.height)
      insets.current = ins
      const vw = Math.max(160, size.width - ins.left - ins.right)
      const vh = Math.max(160, size.height - ins.top - ins.bottom)
      const span = Math.max(spanW, spanD)
      const zoom = THREE.MathUtils.clamp(Math.min(vw / (span * k[0]), vh / (span * k[1])), MIN_ZOOM, MAX_ZOOM)
      const dir = dirOverride ? dirOverride.clone().normalize() : c.position.clone().sub(ctl.target).normalize()
      // sumbu layar kamera (kanan & atas) di ruang dunia
      const right = new THREE.Vector3().crossVectors(c.up, dir).normalize()
      const up = new THREE.Vector3().crossVectors(dir, right).normalize()
      const dx = (ins.left - ins.right) / 2
      const dy = (ins.top - ins.bottom) / 2
      const t = target.clone().addScaledVector(right, -dx / zoom).addScaledVector(up, dy / zoom)
      if (Math.abs(dir.y) > 1e-3) t.addScaledVector(dir, (target.y - t.y) / dir.y)
      animateTo(t.clone().add(dir.multiplyScalar(CAM_DIST)), t, zoom)
    }
    cameraCommands.overview = () => {
      focusFramed(new THREE.Vector3(...CAMERA_DEFAULT.target), BUILDING.width, BUILDING.depth * 0.95, [1.25, 1.25])
    }
    cameraCommands.topView = () => {
      animateTo(new THREE.Vector3(0.001, 120, 0.01), new THREE.Vector3(0, 0, 0), fitZoom() * 1.05)
    }
    cameraCommands.focusPoint = (x, zz, span) => focusFramed(new THREE.Vector3(x, 0.8, zz), span, span, [1.6, 1.25])
    cameraCommands.focusZone = (id) => {
      const z = ZONES.find((zz) => zz.id === id)
      if (!z) return
      focusFramed(new THREE.Vector3((z.x[0] + z.x[1]) / 2, 0.8, (z.z[0] + z.z[1]) / 2), z.x[1] - z.x[0], z.z[1] - z.z[0], [1.7, 1.35])
    }
  })

  // tampilan awal: bingkai seluruh studio di area yang tidak tertutup header/sidebar (setelah UI ter-render)
  useEffect(() => {
    // dibatalkan bila pengguna sudah menggerakkan kamera / memilih ruangan lebih dulu
    const t = window.setTimeout(() => !touched.current && cameraCommands.reset(), 350)
    return () => window.clearTimeout(t)
  }, [])

  useFrame((_, dt) => {
    const c = cam.current
    const ctl = controls.current
    if (!c || !ctl) return
    const a = anim.current
    if (a) {
      a.t = Math.min(1, a.t + dt / a.dur)
      const k = ease(a.t)
      c.position.lerpVectors(a.fromPos, a.toPos, k)
      ctl.target.lerpVectors(a.fromTarget, a.toTarget, k)
      c.zoom = THREE.MathUtils.lerp(a.fromZoom, a.toZoom, k)
      c.updateProjectionMatrix()
      ctl.update()
      if (a.t >= 1) anim.current = null
    }
    // STEP 6: putar otomatis (mode presentasi) – berbasis waktu, kecepatan sama di semua FPS
    if (autoRotate && !anim.current) {
      const off = c.position.clone().sub(ctl.target).applyAxisAngle(Y_AXIS, 0.12 * Math.min(dt, 0.1))
      c.position.copy(ctl.target).add(off)
      ctl.update()
    }
    // STEP 5/6: titik yang tampak di tengah area layar bebas UI dikunci di dalam bangunan → kamera tidak bisa
    // "keluar" menembus dinding saat pan; dinding di antara kamera & ruangan otomatis transparan (Wall.tsx).
    {
      const dir = _dir.copy(c.position).sub(ctl.target).normalize()
      // geser target sepanjang arah pandang ke bidang y = 0.8 (pada kamera ortografis tampilan tidak berubah)
      if (Math.abs(dir.y) > 1e-3 && Math.abs(ctl.target.y - 0.8) > 1e-4) {
        const k = (0.8 - ctl.target.y) / dir.y
        ctl.target.addScaledVector(dir, k)
        c.position.addScaledVector(dir, k)
      }
      const ins = insets.current
      _right.crossVectors(c.up, dir).normalize()
      _up.crossVectors(dir, _right).normalize()
      const vis = _vis.copy(ctl.target).addScaledVector(_right, (ins.left - ins.right) / 2 / c.zoom).addScaledVector(_up, -(ins.top - ins.bottom) / 2 / c.zoom)
      if (Math.abs(dir.y) > 1e-3) vis.addScaledVector(dir, (0.8 - vis.y) / dir.y)
      // luncuran damping setelah jari/mouse dilepas bisa > 1,2 dtk pada FPS rendah → selama target masih
      // bergerak setelah gestur, batas tetap aktif (tanpa ini kamera bisa meluncur keluar gedung)
      const now = performance.now()
      const drift = _last.distanceToSquared(ctl.target) > 1e-8
      _last.copy(ctl.target)
      if (!anim.current && drift && interacting.current !== Infinity && now < interacting.current + 4000) interacting.current = Math.max(interacting.current, now + 300)
      const active = !anim.current && now < interacting.current
      const dx = active ? THREE.MathUtils.clamp(vis.x, -LIM_X, LIM_X) - vis.x : 0
      const dz = active ? THREE.MathUtils.clamp(vis.z, -LIM_Z, LIM_Z) - vis.z : 0
      if (dx || dz) {
        ctl.target.x += dx
        ctl.target.z += dz
        c.position.x += dx
        c.position.z += dz
        vis.x += dx
        vis.z += dz
      }
      visCenter.current.copy(vis)
    }
    // jaga jarak kamera ortografis tetap jauh di luar bangunan (tidak pernah berada di dalam dinding)
    const off = c.position.clone().sub(ctl.target)
    if (Math.abs(off.length() - CAM_DIST) > 0.5) c.position.copy(ctl.target).add(off.setLength(CAM_DIST))

    // STEP 5: indikator area aktif (zona yang sedang dilihat)
    tick.current += dt
    if (tick.current > 0.2) {
      tick.current = 0
      let zone: ZoneId | null = null
      insets.current = viewInsets(size.width, size.height)
      const ins = insets.current
      const vis = visCenter.current
      const vw = size.width - ins.left - ins.right
      if (c.zoom * Math.min(vw, size.height) > 0 && c.zoom > Math.min(vw / (BUILDING.width * 1.25), (size.height - ins.top - ins.bottom) / (BUILDING.depth * 1.25)) * 1.45) {
        let best = Infinity
        for (const z of ZONES) {
          const inside = vis.x >= z.x[0] && vis.x <= z.x[1] && vis.z >= z.z[0] && vis.z <= z.z[1]
          const d = inside ? -1 : Math.hypot(vis.x - (z.x[0] + z.x[1]) / 2, vis.z - (z.z[0] + z.z[1]) / 2)
          if (d < best) {
            best = d
            zone = z.id
          }
        }
      }
      if (studio.get().activeZone !== zone) studio.set({ activeZone: zone })
    }
  })

  return (
    <>
      <OrthographicCamera ref={cam} makeDefault position={CAMERA_DEFAULT.position} zoom={30} near={1} far={420} />
      <OrbitControls
        ref={controls}
        makeDefault
        target={CAMERA_DEFAULT.target}
        enableDamping
        dampingFactor={0.08}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        maxPolarAngle={THREE.MathUtils.degToRad(64)}
        minPolarAngle={0}
        screenSpacePanning
        zoomToCursor
        enablePan
        rotateSpeed={0.8}
        panSpeed={0.9}
        mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        onStart={() => {
          anim.current = null
          touched.current = true
          interacting.current = Infinity
        }}
        onEnd={() => (interacting.current = performance.now() + 1200)}
      />
    </>
  )
}
