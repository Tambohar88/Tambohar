/**
 * Layar animasi "data digital". Setiap jenis feed = satu kanvas kecil yang digambar ulang
 * beberapa kali per detik lalu dipakai bersama oleh banyak monitor (hemat untuk iPhone).
 */
import * as THREE from 'three'
import type { FeedId } from '../../config/workstations'
import { seeded } from '../textures'
import { studio } from '../../state/store'

interface Feed {
  ctx: CanvasRenderingContext2D
  tex: THREE.CanvasTexture
  w: number
  h: number
}

const BIG: FeedId[] = ['sysmap', 'metrics', 'core', 'game']
const feeds = new Map<FeedId, Feed>()
const BG = '#04060f'
const CY = '#38e1ff'
const BL = '#1f8bff'
const PU = '#a43cff'
const MG = '#ff3cf0'
const WH = '#e9f3ff'

export function getFeed(id: FeedId) {
  let f = feeds.get(id)
  if (!f) {
    const big = BIG.includes(id)
    const w = big ? 512 : 320
    const h = id === 'game' ? 288 : big ? 300 : 180
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')!
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    f = { ctx, tex, w, h }
    feeds.set(id, f)
    draw(id, f, 0)
  }
  return f.tex
}

export function updateFeeds(t: number) {
  feeds.forEach((f, id) => {
    draw(id, f, t)
    f.tex.needsUpdate = true
  })
}

function header(ctx: CanvasRenderingContext2D, w: number, title: string, color: string) {
  ctx.fillStyle = 'rgba(255,255,255,0.04)'
  ctx.fillRect(0, 0, w, 22)
  ctx.fillStyle = color
  ctx.fillRect(0, 21, w, 1)
  ctx.font = 'bold 12px monospace'
  ctx.fillStyle = color
  ctx.fillText(title, 8, 15)
  ctx.fillStyle = '#29ff9a'
  ctx.beginPath()
  ctx.arc(w - 12, 11, 4, 0, Math.PI * 2)
  ctx.fill()
}

const codeRnd = seeded(7)
const CODE_LINES = Array.from({ length: 64 }, () => {
  const indent = Math.floor(codeRnd() * 4)
  const parts = Array.from({ length: 1 + Math.floor(codeRnd() * 4) }, () => ({
    w: 10 + codeRnd() * 50,
    c: [CY, PU, WH, MG, BL][Math.floor(codeRnd() * 5)],
  }))
  return { indent, parts }
})

function draw(id: FeedId, f: Feed, t: number) {
  const { ctx, w, h } = f
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, w, h)
  // vinyet halus layar
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, 'rgba(31,139,255,0.10)')
  g.addColorStop(1, 'rgba(164,60,255,0.10)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  switch (id) {
    case 'code': {
      header(ctx, w, 'neo_model.py', CY)
      const off = Math.floor(t * 4)
      for (let i = 0; i < 12; i++) {
        const ln = CODE_LINES[(i + off) % CODE_LINES.length]
        let x = 30 + ln.indent * 14
        const y = 34 + i * 12
        ctx.fillStyle = 'rgba(255,255,255,0.25)'
        ctx.font = '9px monospace'
        ctx.fillText(String(((i + off) % 999) + 1).padStart(3, ' '), 4, y + 6)
        for (const p of ln.parts) {
          ctx.fillStyle = p.c
          ctx.globalAlpha = 0.85
          ctx.fillRect(x, y, p.w, 6)
          x += p.w + 6
        }
        ctx.globalAlpha = 1
      }
      if (Math.floor(t * 2) % 2) {
        ctx.fillStyle = WH
        ctx.fillRect(30 + 120, 34 + 11 * 12, 6, 8)
      }
      break
    }
    case 'terminal': {
      header(ctx, w, 'neo@studio:~$', '#29ff9a')
      ctx.font = '10px monospace'
      const msgs = ['scan port 443 ... OK', 'firewall rule sync', 'auth token rotate', 'packet in 2.4 Gb/s', 'anomaly score 0.02', 'node-07 heartbeat', 'backup snapshot ✓', 'ssh session closed']
      const off = Math.floor(t * 2.5)
      for (let i = 0; i < 11; i++) {
        const m = msgs[(i + off) % msgs.length]
        ctx.fillStyle = i === 10 ? '#29ff9a' : 'rgba(180,255,220,0.7)'
        ctx.fillText('> ' + m, 8, 38 + i * 13)
      }
      break
    }
    case 'graph': {
      header(ctx, w, 'METRICS · GPU LOAD', BL)
      const n = 40
      for (let k = 0; k < 2; k++) {
        ctx.strokeStyle = k ? PU : CY
        ctx.lineWidth = 2
        ctx.beginPath()
        for (let i = 0; i < n; i++) {
          const x = 10 + (i / (n - 1)) * (w - 20)
          const v = 0.5 + 0.3 * Math.sin(i * 0.4 + t * (1.4 + k) + k * 2) + 0.12 * Math.sin(i * 1.3 - t * 3)
          const y = h - 20 - v * (h - 60)
          if (i) ctx.lineTo(x, y)
          else ctx.moveTo(x, y)
        }
        ctx.stroke()
      }
      for (let i = 0; i < 12; i++) {
        const v = 0.3 + 0.6 * Math.abs(Math.sin(i * 0.9 + t * 1.7))
        ctx.fillStyle = i % 2 ? 'rgba(164,60,255,0.5)' : 'rgba(56,225,255,0.5)'
        ctx.fillRect(10 + i * 24, h - 12 - v * 30, 16, v * 30)
      }
      break
    }
    case 'neural': {
      header(ctx, w, 'NEURAL NET · TRAINING', PU)
      const layers = [4, 6, 6, 3]
      const pts: [number, number][][] = layers.map((n, li) =>
        Array.from({ length: n }, (_, i) => [40 + li * ((w - 80) / 3), 40 + ((i + 0.5) / n) * (h - 56)] as [number, number]),
      )
      for (let li = 0; li < pts.length - 1; li++)
        for (const a of pts[li])
          for (const b of pts[li + 1]) {
            const act = (Math.sin(a[1] * 0.05 + b[1] * 0.03 + t * 3 + li) + 1) / 2
            ctx.strokeStyle = `rgba(${act > 0.7 ? '255,60,240' : '56,225,255'},${0.08 + act * 0.35})`
            ctx.beginPath()
            ctx.moveTo(a[0], a[1])
            ctx.lineTo(b[0], b[1])
            ctx.stroke()
          }
      pts.flat().forEach(([x, y], i) => {
        ctx.fillStyle = i % 3 ? CY : MG
        ctx.beginPath()
        ctx.arc(x, y, 5, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.fillStyle = WH
      ctx.font = '10px monospace'
      ctx.fillText(`epoch ${120 + Math.floor(t)}  loss ${(0.42 / (1 + t * 0.01)).toFixed(4)}`, 8, h - 6)
      break
    }
    case 'render': {
      header(ctx, w, 'RENDER · CYCLES', MG)
      // wireframe kubus berputar
      const cx = w / 2
      const cy = h / 2 + 10
      const s = 46
      const a = t * 0.8
      const P = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])))
      const proj = P.map(([x, y, z]) => {
        const X = x * Math.cos(a) - z * Math.sin(a)
        const Z = x * Math.sin(a) + z * Math.cos(a)
        const Y = y * Math.cos(0.5) - Z * Math.sin(0.5)
        return [cx + X * s, cy + Y * s]
      })
      ctx.strokeStyle = CY
      ctx.lineWidth = 1.5
      for (let i = 0; i < 8; i++)
        for (let j = i + 1; j < 8; j++) {
          const d = P[i].reduce((acc, v, k) => acc + (v !== P[j][k] ? 1 : 0), 0)
          if (d === 1) {
            ctx.beginPath()
            ctx.moveTo(proj[i][0], proj[i][1])
            ctx.lineTo(proj[j][0], proj[j][1])
            ctx.stroke()
          }
        }
      const pr = (t * 0.07) % 1
      ctx.fillStyle = 'rgba(255,255,255,0.1)'
      ctx.fillRect(10, h - 14, w - 20, 6)
      ctx.fillStyle = MG
      ctx.fillRect(10, h - 14, (w - 20) * pr, 6)
      break
    }
    case 'chat': {
      header(ctx, w, 'NEO AGENT · CHAT', CY)
      const off = Math.floor(t / 1.6)
      for (let i = 0; i < 5; i++) {
        const k = (i + off) % 7
        const mine = k % 2 === 0
        const bw = 90 + ((k * 37) % 110)
        const x = mine ? w - bw - 10 : 10
        const y = 30 + i * 29
        ctx.fillStyle = mine ? 'rgba(164,60,255,0.55)' : 'rgba(56,225,255,0.25)'
        ctx.beginPath()
        ctx.roundRect(x, y, bw, 22, 8)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.8)'
        ctx.fillRect(x + 8, y + 8, bw * 0.6, 3)
        ctx.fillRect(x + 8, y + 14, bw * 0.35, 3)
      }
      break
    }
    case 'sysmap': {
      header(ctx, w, 'NEO AI STUDIO · SYSTEM MAP', CY)
      // denah mini 18×12 m dengan zona
      const ox = 40
      const oy = 40
      const sc = 24
      const zones: [number, number, number, number, string][] = [
        [-9, -3, -6, -1, BL],
        [-3, 3, -6, -1, CY],
        [3, 9, -6, -1, PU],
        [-9, -1.5, 1.5, 6, MG],
        [1.5, 9, 1.5, 6, '#7b6cff'],
      ]
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.strokeRect(ox, oy, 18 * sc, 12 * sc * 0.85)
      for (const [x0, x1, z0, z1, c] of zones) {
        ctx.fillStyle = c + '33'
        ctx.strokeStyle = c
        const X = ox + (x0 + 9) * sc
        const Y = oy + (z0 + 6) * sc * 0.85
        ctx.fillRect(X + 2, Y + 2, (x1 - x0) * sc - 4, (z1 - z0) * sc * 0.85 - 4)
        ctx.strokeRect(X + 2, Y + 2, (x1 - x0) * sc - 4, (z1 - z0) * sc * 0.85 - 4)
      }
      const core: [number, number] = [ox + 9 * sc, oy + 2.5 * sc * 0.85]
      ;[-7.95, -6, -4.05].forEach((x, i) =>
        [-3.9, -3.1].forEach((z, j) => {
          const X = ox + (x + 9) * sc
          const Y = oy + (z + 6) * sc * 0.85
          const ph = (t * 0.8 + i * 0.3 + j * 0.5) % 1
          ctx.strokeStyle = 'rgba(56,225,255,0.35)'
          ctx.beginPath()
          ctx.moveTo(X, Y)
          ctx.lineTo(core[0], core[1])
          ctx.stroke()
          ctx.fillStyle = WH
          ctx.fillRect(X + (core[0] - X) * ph - 2, Y + (core[1] - Y) * ph - 2, 4, 4)
          ctx.fillStyle = CY
          ctx.beginPath()
          ctx.arc(X, Y, 4, 0, Math.PI * 2)
          ctx.fill()
        }),
      )
      ctx.fillStyle = MG
      ctx.beginPath()
      ctx.arc(core[0], core[1], 7 + Math.sin(t * 4) * 2, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'metrics': {
      header(ctx, w, 'SYSTEM RESOURCES', PU)
      const bars = [
        ['CPU CLUSTER', 0.55 + 0.25 * Math.sin(t * 0.9)],
        ['GPU CLUSTER', 0.72 + 0.2 * Math.sin(t * 1.3 + 1)],
        ['MEMORY', 0.61 + 0.05 * Math.sin(t * 0.4)],
        ['NETWORK', 0.4 + 0.35 * Math.abs(Math.sin(t * 1.9))],
        ['AI AGENTS', 0.8 + 0.1 * Math.sin(t * 2.2)],
      ] as const
      bars.forEach(([label, v], i) => {
        const y = 44 + i * 40
        ctx.font = 'bold 13px monospace'
        ctx.fillStyle = WH
        ctx.fillText(label, 16, y)
        ctx.fillText(Math.round(v * 100) + '%', w - 60, y)
        ctx.fillStyle = 'rgba(255,255,255,0.08)'
        ctx.fillRect(16, y + 8, w - 32, 12)
        const gr = ctx.createLinearGradient(16, 0, w - 16, 0)
        gr.addColorStop(0, BL)
        gr.addColorStop(1, i % 2 ? MG : PU)
        ctx.fillStyle = gr
        ctx.fillRect(16, y + 8, (w - 32) * v, 12)
      })
      break
    }
    case 'game': {
      drawGame(ctx, w, h, t)
      return
    }
    case 'core': {
      header(ctx, w, 'NEO CORE · AI STATUS', CY)
      const cx = w / 2
      const cy = h / 2 + 4
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i % 2 ? PU : CY
        ctx.lineWidth = 3
        ctx.beginPath()
        const a = t * (0.8 + i * 0.4) * (i % 2 ? -1 : 1)
        ctx.arc(cx, cy, 30 + i * 22, a, a + Math.PI * (0.8 + i * 0.25))
        ctx.stroke()
      }
      ctx.fillStyle = CY
      ctx.beginPath()
      ctx.arc(cx, cy, 16 + Math.sin(t * 3) * 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.font = 'bold 26px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#29ff9a'
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 4)
      ctx.fillText('SYSTEM ONLINE', cx, h - 18)
      ctx.globalAlpha = 1
      ctx.textAlign = 'start'
      break
    }
  }
  // garis scan
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  ctx.fillRect(0, ((t * 60) % (h + 40)) - 20, w, 10)
}

/** Interval gambar ulang feed (detik): lebih jarang di HP agar hemat baterai. */
/** interval update layar monitor (detik) – diatur oleh AdaptiveGraphics (STEP 6) */
export const feedConfig = { interval: /iPhone|iPad|Android/i.test(navigator.userAgent) ? 0.15 : 0.1 }

/* ================= NEO DRIFT – game balap antariksa original (STEP 3) ================= */
const starRnd = seeded(31)
const STARS = Array.from({ length: 70 }, () => [starRnd(), starRnd() * 0.5, 0.5 + starRnd()])
const ENEMY_LANES = [-0.6, -0.2, 0.2, 0.6]

function drawGame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const hor = h * 0.48
  // langit gradasi + bintang
  const sky = ctx.createLinearGradient(0, 0, 0, hor)
  sky.addColorStop(0, '#05021a')
  sky.addColorStop(0.7, '#2a0b5c')
  sky.addColorStop(1, '#7a1bb5')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, hor)
  for (const [x, y, s] of STARS) {
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * s * 2 + x * 9))
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x * w, y * h, s * 1.6, s * 1.6)
  }
  ctx.globalAlpha = 1
  // matahari neon bergaris
  const sunR = 58
  const sg = ctx.createLinearGradient(0, hor - sunR * 2, 0, hor)
  sg.addColorStop(0, '#38e1ff')
  sg.addColorStop(1, '#ff3cf0')
  ctx.fillStyle = sg
  ctx.beginPath()
  ctx.arc(w / 2, hor, sunR, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = '#2a0b5c'
  for (let i = 0; i < 5; i++) ctx.fillRect(w / 2 - sunR, hor - 8 - i * 11, sunR * 2, 2 + i * 0.6)
  // pegunungan kristal
  ctx.fillStyle = '#12062e'
  ctx.beginPath()
  ctx.moveTo(0, hor)
  for (let x = 0; x <= w; x += 32) ctx.lineTo(x, hor - 12 - Math.abs(Math.sin(x * 0.05)) * 34)
  ctx.lineTo(w, hor)
  ctx.fill()
  // lantai grid perspektif yang bergerak
  ctx.fillStyle = '#070214'
  ctx.fillRect(0, hor, w, h - hor)
  ctx.strokeStyle = 'rgba(56,225,255,0.75)'
  ctx.lineWidth = 1.2
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath()
    ctx.moveTo(w / 2 + i * 6, hor)
    ctx.lineTo(w / 2 + i * 70, h)
    ctx.stroke()
  }
  const speed = (t * 1.6) % 1
  for (let i = 0; i < 10; i++) {
    const z = (i + speed) / 10
    const y = hor + Math.pow(z, 2.2) * (h - hor)
    ctx.strokeStyle = `rgba(255,60,240,${0.2 + z * 0.7})`
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
  // rintangan (kristal) yang mendekat
  for (let k = 0; k < 4; k++) {
    const z = (t * 0.45 + k * 0.27) % 1
    const lane = ENEMY_LANES[(k * 3 + Math.floor(t * 0.45 + k * 0.27)) % 4]
    const y = hor + Math.pow(z, 2.2) * (h - hor)
    const x = w / 2 + lane * z * w * 0.55
    const s = 4 + z * 22
    ctx.fillStyle = k % 2 ? '#38e1ff' : '#ffb03c'
    ctx.beginPath()
    ctx.moveTo(x, y - s)
    ctx.lineTo(x + s * 0.6, y)
    ctx.lineTo(x, y + s * 0.4)
    ctx.lineTo(x - s * 0.6, y)
    ctx.fill()
  }
  // kapal pemain (bergoyang)
  const s = studio.get()
  const px = w / 2 + Math.sin(t * 1.3) * w * 0.22
  const py = h - 34
  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(Math.cos(t * 1.3) * 0.25)
  ctx.fillStyle = '#e9f3ff'
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.lineTo(26, 10)
  ctx.lineTo(0, 4)
  ctx.lineTo(-26, 10)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#38e1ff'
  ctx.fillRect(-14, 9, 8, 4 + Math.random() * 6)
  ctx.fillRect(6, 9, 8, 4 + Math.random() * 6)
  ctx.restore()
  if (s.controllers[1]) {
    // kapal pemain 2
    const qx = w / 2 - Math.sin(t * 1.1 + 1) * w * 0.25
    ctx.fillStyle = '#ff3cf0'
    ctx.beginPath()
    ctx.moveTo(qx, py - 10)
    ctx.lineTo(qx + 18, py + 12)
    ctx.lineTo(qx - 18, py + 12)
    ctx.fill()
  }
  // HUD
  ctx.font = 'bold 18px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('NEO DRIFT', 12, 24)
  ctx.font = 'bold 13px monospace'
  ctx.fillStyle = '#38e1ff'
  ctx.fillText('SCORE ' + String(Math.floor(t * 137) % 1000000).padStart(6, '0'), 12, 42)
  ctx.textAlign = 'right'
  ctx.fillStyle = s.controllers[0] ? '#29ff9a' : 'rgba(255,255,255,0.35)'
  ctx.fillText((s.controllers[0] ? '● ' : '○ ') + 'P1', w - 50, 24)
  ctx.fillStyle = s.controllers[1] ? '#ff3cf0' : 'rgba(255,255,255,0.35)'
  ctx.fillText((s.controllers[1] ? '● ' : '○ ') + 'P2', w - 12, 24)
  ctx.fillStyle = '#ffb03c'
  ctx.fillText('LAP ' + (1 + (Math.floor(t / 20) % 3)) + '/3', w - 12, 42)
  ctx.textAlign = 'start'
  // garis scan CRT
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
}
