/**
 * STEP 3 – penempatan furnitur Gaming Lounge & Relaxing Corner.
 * Zona dari layout.ts:  Gaming Lounge x[-9,-1.5] z[1.5,6]  ·  Relaxing Corner x[1.5,9] z[1.5,6]
 * Dinding dalam: x = ±8.9, z = 5.9. Jendela depan mulai y = 0.9, jendela samping mulai y = 0.7.
 */

/* ===================== GAMING LOUNGE ===================== */
export const LOUNGE = {
  /** dinding media berdiri bebas di depan jendela kiri; TV menghadap +X */
  mediaWall: { x: -8.55, z: 3.75, width: 2.4, height: 2.55, thickness: 0.1 },
  /** TV 85″ (16:9): 1,88 × 1,06 m */
  tv: { width: 1.88, height: 1.06, centerY: 1.32, inch: 85 },
  mediaTable: { x: -8.25, z: 3.75, width: 2.0, depth: 0.42, height: 0.45 },
  speakers: [
    { x: -8.35, z: 2.2 },
    { x: -8.35, z: 5.3 },
  ],
  speaker: { w: 0.28, h: 1.05, d: 0.3 },
  /** Sofa L: bagian utama menghadap TV (-X), bagian samping menghadap -Z */
  sofa: {
    main: { x: [-5.9, -5.0] as [number, number], z: [2.4, 5.0] as [number, number] },
    ret: { x: [-7.4, -5.9] as [number, number], z: [4.1, 5.0] as [number, number] },
    seatH: 0.42,
    backH: 0.84,
    seats: 5,
  },
  table: { x: -6.75, z: 3.4, w: 0.9, d: 0.55, h: 0.38 },
  rug: { x: -6.7, z: 3.7, w: 3.0, d: 2.6 },
  /** rak koleksi game rendah di bawah jendela depan */
  rack: { x: -5.7, z: 5.7, width: 2.0, depth: 0.3, height: 0.85 },
} as const

/* ===================== RELAXING CORNER ===================== */
export const RELAX = {
  /** dua kursi santai menghadap jendela besar sisi kanan */
  chairs: [
    { x: 7.3, z: 2.85, rotY: Math.PI / 2 - 0.28 },
    { x: 7.3, z: 4.65, rotY: Math.PI / 2 + 0.28 },
  ],
  table: { x: 7.45, z: 3.75, r: 0.32, h: 0.44 },
  rug: { x: 7.3, z: 3.75, r: 1.35 },
  counter: { x: 4.1, z: 5.62, width: 1.6, depth: 0.46, height: 0.88 },
  coffeeMachine: { x: 3.75 },
  bookshelf: { x: 2.35, z: 5.68, width: 1.2, depth: 0.34, height: 2.1 },
  plants: [
    { x: 8.3, z: 5.35, size: 1.15 },
    { x: 8.3, z: 2.05, size: 0.95 },
  ],
  floorLamp: { x: 6.35, z: 2.05 },
  pendant: { x: 7.45, z: 3.75, y: 2.45 },
} as const
