import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { robotSelectId, TRAVEL_SPEED, WORK_SPOTS, type RobotId } from '../../config/robots'
import { ROBOT_LIVE, useRobotWork } from './common'

/** status perjalanan tiap robot – dibaca animasi robot (berhenti patroli/berputar saat pergi) */
export const TRAVEL: Record<RobotId, { away: boolean; moving: boolean; speed: number; atDesk: boolean }> = {
  nexo: { away: false, moving: false, speed: 0, atDesk: false },
  pixi: { away: false, moving: false, speed: 0, atDesk: false },
  volt: { away: false, moving: false, speed: 0, atDesk: false },
  lumi: { away: false, moving: false, speed: 0, atDesk: false },
  orbit: { away: false, moving: false, speed: 0, atDesk: false },
}

const V2 = THREE.Vector2
/** hanya mode pengembangan: pengali kecepatan untuk pengujian otomatis */
const DEV_K = () => (import.meta.env.DEV ? Number((window as unknown as { __travelK?: number }).__travelK) || 1 : 1)
/**
 * Membungkus satu robot: saat robotnya mengerjakan tugas (status "working"), robot berjalan dari tempatnya
 * lewat koridor ke meja kerja, bekerja di sana, lalu kembali saat tugas selesai.
 * Transformasi: posisi sekarang + arah hadap, dikurangi posisi rumah → animasi asli robot tetap berjalan.
 */
export function Commute({ id, children }: { id: RobotId; children: ReactNode }) {
  const work = useRobotWork()[id]
  const wantDesk = work?.state === 'working'
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const st = useMemo(() => ({ home: new V2(), cur: new V2(), yaw: 0, route: [] as THREE.Vector2[], goal: 'home' as 'home' | 'desk', away: false }), [])
  const want = useRef(false)
  want.current = wantDesk
  const spot = WORK_SPOTS[id]
  const sid = robotSelectId(id)

  useFrame((_, dtRaw) => {
    // waktu nyata (bukan per frame) agar lama perjalanan sama di perangkat lambat
    const dt = Math.min(dtRaw, 0.25)
    const T = TRAVEL[id]
    const goal = want.current ? 'desk' : 'home'
    if (goal !== st.goal) {
      if (!st.away && goal === 'desk') {
        // berangkat: rumah = posisi saat ini (NEXO/PIXI berhenti di titik lintasannya)
        const p = ROBOT_LIVE[sid]?.pos
        if (p) st.home.set(p.x, p.z)
        st.cur.copy(st.home)
        st.away = true
      }
      st.goal = goal
      const tgt = goal === 'desk' ? new V2(spot.x, spot.z) : st.home.clone()
      st.route = [new V2(st.cur.x, spot.lane), new V2(tgt.x, spot.lane), tgt]
    }
    let moving = false
    if (st.away && st.route.length) {
      let step = TRAVEL_SPEED[id] * dt * DEV_K()
      while (step > 0 && st.route.length) {
        const to = st.route[0]
        const d = to.clone().sub(st.cur)
        const len = d.length()
        if (len < 1e-4) {
          st.route.shift()
          continue
        }
        const yawTo = Math.atan2(d.x, d.y)
        let dy = yawTo - st.yaw
        dy = Math.atan2(Math.sin(dy), Math.cos(dy))
        st.yaw += dy * (1 - Math.exp(-8 * dt))
        const mv = Math.min(step, len)
        st.cur.addScaledVector(d.normalize(), mv)
        step -= mv
        moving = true
        if (mv >= len) st.route.shift()
      }
    }
    // tiba: hadap meja / kembali hadap semula di rumah
    if (st.away && !st.route.length) {
      const target = st.goal === 'desk' ? spot.yaw : Math.round(st.yaw / (Math.PI * 2)) * Math.PI * 2
      let dy = target - st.yaw
      if (st.goal === 'desk') dy = Math.atan2(Math.sin(dy), Math.cos(dy))
      st.yaw += dy * (1 - Math.exp(-5 * dt))
      if (st.goal === 'home' && Math.abs(dy) < 0.01) {
        st.away = false
        st.yaw = 0
      }
    }
    T.away = st.away
    T.moving = moving
    T.speed = moving ? TRAVEL_SPEED[id] : 0
    T.atDesk = st.away && st.goal === 'desk' && !st.route.length
    if (outer.current && inner.current) {
      if (st.away) {
        outer.current.position.set(st.cur.x, 0, st.cur.y)
        outer.current.rotation.y = st.yaw
        inner.current.position.set(-st.home.x, 0, -st.home.y)
      } else {
        outer.current.position.set(0, 0, 0)
        outer.current.rotation.y = 0
        inner.current.position.set(0, 0, 0)
      }
    }
    const live = ROBOT_LIVE[sid]
    if (live && st.away) live.status = T.atDesk ? `Bekerja di ${spot.desk}` : st.goal === 'desk' ? `Menuju ${spot.desk}` : 'Kembali ke area robot'
  })
  return (
    <group ref={outer} name={sid + '-commute'}>
      <group ref={inner}>{children}</group>
    </group>
  )
}
