import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { feedConfig, updateFeeds } from './screens'
import { RgbDriver } from './kit'

/** Penggerak animasi global STEP 2: siklus RGB + feed layar (throttled). */
export function FurnitureDrivers() {
  const acc = useRef(0)
  useFrame(({ clock }, dt) => {
    acc.current += dt
    if (acc.current >= feedConfig.interval) {
      acc.current = 0
      updateFeeds(clock.elapsedTime)
    }
  })
  return <RgbDriver />
}
