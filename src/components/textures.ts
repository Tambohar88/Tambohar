import * as THREE from 'three'

/** Generator acak deterministik agar kota selalu sama setiap dibuka. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Lantai ubin gelap 1×1 m dengan garis tipis biru. */
export function makeFloorTexture() {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#0b0d18'
    ctx.fillRect(0, 0, 256, 256)
    const g = ctx.createLinearGradient(0, 0, 256, 256)
    g.addColorStop(0, 'rgba(60,80,160,0.10)')
    g.addColorStop(1, 'rgba(140,60,200,0.06)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = 'rgba(80,140,255,0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(1, 1, 254, 254)
    ctx.strokeStyle = 'rgba(80,140,255,0.10)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(128, 0)
    ctx.lineTo(128, 256)
    ctx.moveTo(0, 128)
    ctx.lineTo(256, 128)
    ctx.stroke()
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Fasad gedung kota: jendela menyala acak. */
export function makeFacadeTexture(seed: number, palette: string[]) {
  const rnd = seeded(seed)
  return canvasTexture(128, 256, (ctx) => {
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, 128, 256)
    const cols = 8
    const rows = 32
    const cw = 128 / cols
    const rh = 256 / rows
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = rnd()
        if (v < 0.42) continue
        ctx.globalAlpha = 0.35 + rnd() * 0.65
        ctx.fillStyle = palette[Math.floor(rnd() * palette.length)]
        ctx.fillRect(c * cw + 3, r * rh + 2, cw - 6, rh - 4)
      }
    }
    ctx.globalAlpha = 1
    // garis neon horizontal khas anime-cyberpunk
    ctx.fillStyle = palette[0]
    for (let r = 0; r < 3; r++) ctx.fillRect(0, Math.floor(rnd() * 230), 128, 2)
    // sudut kiri-bawah selalu hitam (dipakai UV atap gedung)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 240, 16, 16)
  })
}

/** Papan nama neon di atas pintu. */
export function makeSignTexture(text: string) {
  return canvasTexture(1024, 160, (ctx) => {
    ctx.fillStyle = '#05060d'
    ctx.fillRect(0, 0, 1024, 160)
    ctx.font = 'bold 84px "Segoe UI", "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = '#38e1ff'
    ctx.shadowBlur = 28
    ctx.fillStyle = '#bff3ff'
    ctx.fillText(text, 512, 84)
    ctx.shadowColor = '#a43cff'
    ctx.shadowBlur = 0
    ctx.fillStyle = '#a43cff'
    ctx.fillRect(120, 140, 784, 6)
  })
}

/** Tanah kota dengan jalan bercahaya. */
export function makeGroundTexture() {
  const tex = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#05060c'
    ctx.fillRect(0, 0, 512, 512)
    ctx.strokeStyle = 'rgba(56,140,255,0.55)'
    ctx.lineWidth = 3
    ctx.strokeRect(0, 0, 512, 512)
    ctx.strokeStyle = 'rgba(164,60,255,0.35)'
    ctx.setLineDash([24, 18])
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(256, 0)
    ctx.lineTo(256, 512)
    ctx.moveTo(0, 256)
    ctx.lineTo(512, 256)
    ctx.stroke()
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Label zona berbentuk pil (dipakai sebagai sprite 3D, tanpa DOM). */
export function makeLabelTexture(text: string, color: string) {
  const font = 'bold 44px "Segoe UI", "Helvetica Neue", Arial, sans-serif'
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font
  const label = text.toUpperCase()
  const w = Math.ceil(probe.measureText(label).width + 90)
  const h = 96
  const tex = canvasTexture(w, h, (ctx) => {
    const r = 34
    const x = 12
    const y = 14
    const bw = w - 24
    const bh = h - 28
    ctx.shadowColor = color
    ctx.shadowBlur = 16
    ctx.beginPath()
    ctx.roundRect(x, y, bw, bh, r)
    ctx.fillStyle = 'rgba(6,7,18,0.86)'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = color
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, w / 2, h / 2 + 2)
  })
  return { tex, aspect: w / h }
}
