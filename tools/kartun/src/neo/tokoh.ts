// Tokoh khas NEO (gaya kanal pengguna): kepala bulat besar, blangkon batik cokelat dengan hiasan emas,
// mata cokelat besar, pipi merona, syal bergaris, jaket berkancing emas, sarung tangan putih, kaki balok.
// Digambar di kanvas 600×1000 (telapak di y = 975), sama seperti kartu tokoh engine kartun.
export const INKC = "#241726";

export type Face = "neutral" | "smile" | "laugh" | "shock" | "stern" | "nervous" | "sad" | "dazed" | "angry";
export type Pose = "stand" | "wave" | "shock" | "sit" | "walk" | "run" | "point" | "talk" | "torch" | "sword" | "kneel";
export interface Look {
  jacket: string; pants: string; shoes: string;
  scarf?: [string, string] | null;
  head?: "blangkon" | "hijab" | "hair" | "crown" | "helmet";
  hijab?: string; hair?: string;
  skin?: string; moustache?: boolean; pocket?: boolean; badge?: boolean; kid?: boolean; coat?: boolean;
}
export interface DrawOpts { face: Face; pose: Pose; blink?: boolean; phase?: number; wave?: number; /** bicara: 0 tutup, 1 setengah, 2 lebar */ talk?: number; /** tampak belakang (kamera di belakang tokoh) */ back?: boolean }

type G = CanvasRenderingContext2D;
const W = 9; // tebal tinta

const rr = (g: G, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
const fillInk = (g: G, fill: string, w = W) => { g.fillStyle = fill; g.fill(); g.lineWidth = w; g.strokeStyle = INKC; g.lineJoin = "round"; g.stroke(); };
const circle = (g: G, x: number, y: number, r: number, fill: string, w = W) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); fillInk(g, fill, w); };
const ell = (g: G, x: number, y: number, rx: number, ry: number, fill: string, w = W) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); fillInk(g, fill, w); };
const line = (g: G, pts: [number, number][], w = W, col = INKC) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = w; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(); };

/** lengan: kapsul dari bahu (sx,sy) dengan sudut a (0 = lurus ke bawah), diakhiri sarung tangan putih */
const arm = (g: G, sx: number, sy: number, a: number, len: number, col: string, wdt: number) => {
  g.save(); g.translate(sx, sy); g.rotate(a);
  rr(g, -wdt / 2, -10, wdt, len, wdt / 2); fillInk(g, col);
  g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(-wdt / 2 + 4, len - 22, wdt - 8, 10);
  g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(-wdt / 2 + 6, 4, 6, len - 40);
  // sarung tangan
  circle(g, 0, len + 6, wdt * 0.62, "#ffffff");
  line(g, [[-wdt * 0.25, len + 2], [-wdt * 0.25, len + 16]], 5);
  line(g, [[wdt * 0.12, len + 2], [wdt * 0.12, len + 17]], 5);
  g.restore();
};

/** sepatu: badan bulat, sol gelap, tali & kilap */
const shoe = (g: G, x: number, y: number, s: number, col: string) => {
  g.beginPath(); g.moveTo(x - 36, y - 4); g.quadraticCurveTo(x - 38, y - 34, x - 6, y - 36); g.quadraticCurveTo(x + 30 + s * 6, y - 34, x + 40, y - 12); g.quadraticCurveTo(x + 42, y - 2, x + 30, y - 2); g.closePath(); fillInk(g, col, 7);
  rr(g, x - 38, y - 10, 82, 12, 6); fillInk(g, "#2a1d1a", 6);
  line(g, [[x - 14, y - 30], [x + 2, y - 24]], 4, "#f4efe6"); line(g, [[x - 10, y - 22], [x + 6, y - 17]], 4, "#f4efe6");
  g.save(); g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x + 18, y - 24, 9, 4, -0.3, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill(); g.restore();
};

const blangkon = (g: G, cx: number, top: number, r: number) => {
  // kubah batik
  g.save();
  g.beginPath(); g.moveTo(cx - r * 1.02, top + r * 0.95); g.bezierCurveTo(cx - r * 1.05, top + r * 0.05, cx - r * 0.55, top - r * 0.12, cx, top - r * 0.12);
  g.bezierCurveTo(cx + r * 0.55, top - r * 0.12, cx + r * 1.05, top + r * 0.05, cx + r * 1.02, top + r * 0.95); g.closePath();
  g.fillStyle = "#8a4a24"; g.fill(); g.clip();
  // motif batik: sisik kecil
  for (let y = top - r * 0.2; y < top + r; y += 16) for (let x = cx - r * 1.1 + ((y / 16) % 2) * 9; x < cx + r * 1.1; x += 18) {
    g.beginPath(); g.arc(x, y, 7, Math.PI, 0); g.lineWidth = 3; g.strokeStyle = "#4e2410"; g.stroke();
    g.beginPath(); g.arc(x, y - 2, 2, 0, Math.PI * 2); g.fillStyle = "#d9a04a"; g.fill();
  }
  g.restore();
  g.beginPath(); g.moveTo(cx - r * 1.02, top + r * 0.95); g.bezierCurveTo(cx - r * 1.05, top + r * 0.05, cx - r * 0.55, top - r * 0.12, cx, top - r * 0.12);
  g.bezierCurveTo(cx + r * 0.55, top - r * 0.12, cx + r * 1.05, top + r * 0.05, cx + r * 1.02, top + r * 0.95); g.closePath();
  g.lineWidth = W; g.strokeStyle = INKC; g.stroke();
  // pita oranye
  rr(g, cx - r * 1.06, top + r * 0.78, r * 2.12, r * 0.24, 10); fillInk(g, "#e8782a");
  // hiasan emas (belah ketupat)
  g.beginPath(); g.moveTo(cx, top + r * 0.18); g.lineTo(cx + r * 0.16, top + r * 0.62); g.lineTo(cx, top + r * 0.98); g.lineTo(cx - r * 0.16, top + r * 0.62); g.closePath(); fillInk(g, "#f0b43a", 6);
  line(g, [[cx, top + r * 0.3], [cx, top + r * 0.86]], 4, "#a86a18");
};

const face = (g: G, cx: number, cy: number, r: number, f: Face, blink: boolean, skin: string, moustache?: boolean, talk = 0) => {
  const ex = r * 0.36, ey = cy + r * 0.05, er = r * 0.2;
  // pipi
  g.save(); g.globalAlpha = 0.45; g.fillStyle = "#f29a9a";
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * r * 0.58, cy + r * 0.38, r * 0.17, r * 0.1, 0, 0, Math.PI * 2); g.fill(); }
  g.restore();
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    if (blink || f === "laugh") { g.beginPath(); g.arc(x, ey + (f === "laugh" ? 6 : 0), er * 0.8, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 7; g.strokeStyle = INKC; g.lineCap = "round"; g.stroke(); continue; }
    if (f === "dazed") { g.beginPath(); for (let a = 0; a < 12; a += 0.3) { const rr2 = 2 + a * 1.6; g.lineTo(x + Math.cos(a) * rr2, ey + Math.sin(a) * rr2); } g.lineWidth = 4; g.strokeStyle = INKC; g.stroke(); circle(g, x, ey, er, "rgba(0,0,0,0)", 6); continue; }
    const big = f === "shock" ? 1.18 : 1;
    circle(g, x, ey, er * big, "#ffffff", 6);
    const ir = f === "shock" ? er * 0.42 : er * 0.68;
    g.beginPath(); g.arc(x + s * (f === "nervous" ? 4 : 0), ey + 2, ir, 0, Math.PI * 2); g.fillStyle = "#8a4a1e"; g.fill();
    g.beginPath(); g.arc(x + s * (f === "nervous" ? 4 : 0), ey + 2, ir * 0.5, 0, Math.PI * 2); g.fillStyle = "#1a0d0a"; g.fill();
    g.beginPath(); g.arc(x - ir * 0.35, ey - ir * 0.35, ir * 0.25, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
    if (f === "stern") line(g, [[x - er * 1.1, ey - er * 1.3 + s * 4 * -1], [x + er * 1.1, ey - er * 1.3 + s * 4]], 7);
    else if (f === "angry") line(g, [[x - er * 1.2, ey - er * 1.15 - s * 14], [x + er * 1.2, ey - er * 1.15 + s * 14]], 9);
    else if (f === "sad" || f === "nervous") line(g, [[x - er, ey - er * 1.35 - s * 6], [x + er, ey - er * 1.35 + s * 6]], 6);
    else { g.beginPath(); g.arc(x, ey - er * 0.6, er * 1.1, Math.PI * (f === "shock" ? 1.25 : 1.3), Math.PI * (f === "shock" ? 1.75 : 1.7)); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke(); }
  }
  // hidung
  g.beginPath(); g.arc(cx, cy + r * 0.3, r * 0.06, 0.2, Math.PI - 0.2); g.lineWidth = 5; g.strokeStyle = INKC; g.stroke();
  if (moustache) { g.beginPath(); g.ellipse(cx - r * 0.16, cy + r * 0.47, r * 0.17, r * 0.07, -0.25, 0, Math.PI * 2); g.ellipse(cx + r * 0.16, cy + r * 0.47, r * 0.17, r * 0.07, 0.25, 0, Math.PI * 2); g.fillStyle = "#3a2418"; g.fill(); }
  const my = cy + r * 0.58;
  // emosi lebih jelas: air mata (sedih), keringat (cemas), garis kaget
  if (f === "sad") for (const sx of [-1, 1]) {
    const x = cx + sx * ex, y0 = ey + er * 0.9;
    g.beginPath(); g.moveTo(x - 7, y0); g.quadraticCurveTo(x - 9, y0 + r * 0.3, x - 3, y0 + r * 0.42); g.quadraticCurveTo(x + 6, y0 + r * 0.3, x + 7, y0); g.closePath();
    g.fillStyle = "rgba(120,200,255,0.9)"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#3a8fd0"; g.stroke();
  }
  if (f === "nervous" || f === "dazed") {
    const x = cx + r * 0.78, y = cy - r * 0.35;
    g.beginPath(); g.moveTo(x, y - 26); g.quadraticCurveTo(x + 18, y + 4, x, y + 12); g.quadraticCurveTo(x - 18, y + 4, x, y - 26); g.closePath();
    g.fillStyle = "#bfe9ff"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#3a8fd0"; g.stroke();
  }
  if (f === "shock") for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + sx * (0.55 + k * 0.32), x0 = cx + Math.cos(a) * r * 1.12, y0 = cy + Math.sin(a) * r * 1.12;
    line(g, [[x0, y0], [x0 + Math.cos(a) * 26, y0 + Math.sin(a) * 26]], 6);
  }
  if (f === "angry") { g.save(); g.globalAlpha = 0.3; g.fillStyle = "#e23b3b"; for (const s2 of [-1, 1]) { g.beginPath(); g.ellipse(cx + s2 * r * 0.58, cy + r * 0.36, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); g.fill(); } g.restore();
    line(g, [[cx + r * 0.62, cy - r * 0.62], [cx + r * 0.8, cy - r * 0.48]], 6, "#d23b35"); line(g, [[cx + r * 0.8, cy - r * 0.66], [cx + r * 0.64, cy - r * 0.46]], 6, "#d23b35"); }
  // mulut bicara (ikut narasi) – bentuk tetap mengikuti emosi
  if (talk > 0 && f !== "laugh" && f !== "shock") {
    const w = r * (f === "smile" ? 0.22 : f === "sad" || f === "nervous" ? 0.13 : 0.16), h = r * (talk > 1 ? 0.17 : 0.09);
    const y = my + (f === "sad" ? r * 0.04 : 0);
    g.beginPath();
    if (f === "smile") { g.moveTo(cx - w, y - h * 0.3); g.quadraticCurveTo(cx, y + h * 1.6, cx + w, y - h * 0.3); g.closePath(); }
    else g.ellipse(cx, y, w, h, 0, 0, Math.PI * 2);
    fillInk(g, "#7a1e2a", 6);
    g.save(); g.clip(); g.beginPath(); g.ellipse(cx, y + h * 0.9, w * 0.7, h * 0.6, 0, 0, Math.PI * 2); g.fillStyle = "#e86e78"; g.fill(); g.restore();
    void skin; return;
  }
  switch (f) {
    case "smile": g.beginPath(); g.arc(cx, my - r * 0.12, r * 0.2, 0.25 * Math.PI, 0.75 * Math.PI); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke(); break;
    case "laugh": g.beginPath(); g.moveTo(cx - r * 0.24, my - r * 0.05); g.quadraticCurveTo(cx, my + r * 0.4, cx + r * 0.24, my - r * 0.05); g.closePath(); fillInk(g, "#7a1e2a", 6);
      g.beginPath(); g.ellipse(cx, my + r * 0.12, r * 0.1, r * 0.06, 0, 0, Math.PI * 2); g.fillStyle = "#e86e78"; g.fill(); break;
    case "shock": ell(g, cx, my + r * 0.04, r * 0.1, r * 0.14, "#7a1e2a", 6); break;
    case "stern": line(g, [[cx - r * 0.14, my], [cx + r * 0.14, my]], 6); break;
    case "angry": rr(g, cx - r * 0.2, my - r * 0.06, r * 0.4, r * 0.14, 6); fillInk(g, "#ffffff", 6); line(g, [[cx - r * 0.2, my + r * 0.01], [cx + r * 0.2, my + r * 0.01]], 3); break;
    case "nervous": { const p: [number, number][] = []; for (let i = 0; i <= 8; i++) p.push([cx - r * 0.18 + i * r * 0.045, my + Math.sin(i * 1.6) * 4]); line(g, p, 5); break; }
    case "sad": g.beginPath(); g.arc(cx, my + r * 0.12, r * 0.16, 1.2 * Math.PI, 1.8 * Math.PI); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke(); break;
    case "dazed": { const p: [number, number][] = []; for (let i = 0; i <= 8; i++) p.push([cx - r * 0.18 + i * r * 0.045, my + Math.sin(i * 1.3) * 5]); line(g, p, 5); break; }
    default: g.beginPath(); g.arc(cx, my - r * 0.06, r * 0.13, 0.2 * Math.PI, 0.8 * Math.PI); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke();
  }
  void skin;
};

/** gambar satu tokoh NEO ke kanvas 600×1000 */
export function drawTokoh(g: G, L: Look, o: DrawOpts) {
  const kid = !!L.kid, skin = L.skin ?? "#ffe6d2";
  const sole = 975, legH = kid ? 150 : 215, torsoH = kid ? 210 : 280, headR = kid ? 150 : 140;
  const ph = o.phase ?? 0, running = o.pose === "run", walking = o.pose === "walk" || running, sitting = o.pose === "sit" || o.pose === "kneel";
  const bob = walking ? (running ? 16 : 8) * Math.abs(Math.sin(ph * Math.PI * 2)) : 0;
  g.save();
  if (running) { g.translate(300, 975); g.rotate(0.13); g.translate(-300, -975); }
  const hip = sitting ? sole - 90 : sole - legH - bob;
  const tTop = hip - torsoH, cx = 300, tw = kid ? 170 : 200;
  // kaki
  for (const s of [-1, 1]) {
    const lift = walking ? Math.max(0, Math.sin(ph * Math.PI * 2 * 1 + (s > 0 ? Math.PI : 0))) * (running ? 60 : 34) : 0;
    const lx = cx + s * tw * 0.24;
    if (sitting) { rr(g, lx - 27, hip - 10, 54, 70, 12); fillInk(g, L.pants); shoe(g, lx + s * 8, hip + 84, s, L.shoes); continue; }
    const lh = legH - 12 - lift + bob;
    rr(g, lx - 27, hip - 10, 54, lh, 12); fillInk(g, L.pants);
    // lipatan celana + manset
    line(g, [[lx + s * 6, hip + 20], [lx + s * 6, hip - 10 + lh - 26]], 3, "rgba(36,23,38,0.35)");
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(lx - 23, hip - 10 + lh - 20, 46, 8);
    shoe(g, lx + s * 8, sole - lift, s, L.shoes);
  }
  // lengan belakang badan (posisi diam / jalan)
  const aw = kid ? 44 : 50, aLen = kid ? 160 : 205;
  const swing = walking ? (running ? 0.85 : 0.35) * Math.sin(ph * Math.PI * 2) : 0;
  let aL = 0.12 + swing, aR = -0.12 - swing;
  if (o.pose === "wave") aR = -2.5 + 0.35 * (o.wave ?? 0);
  if (o.pose === "shock") { aL = 2.6; aR = -2.6; }
  if (o.pose === "point") aR = -1.85;
  if (o.pose === "talk") { aR = -0.65 - 0.45 * (o.wave ?? 0); aL = 0.3 + 0.15 * (o.wave ?? 0); }
  if (o.pose === "torch") aR = -2.75;
  if (o.pose === "sword") { aR = -1.35 - 0.5 * (o.wave ?? 0); aL = 0.5; }
  if (o.pose === "sit") { aL = -0.3; aR = 0.3; }
  if (o.pose === "kneel") { aL = -0.9; aR = 0.9; }
  // badan
  rr(g, cx - tw / 2, tTop, tw, torsoH, 34); fillInk(g, L.jacket);
  // volume: sisi kanan lebih gelap, kilap kiri
  g.save(); rr(g, cx - tw / 2, tTop, tw, torsoH, 34); g.clip();
  g.fillStyle = "rgba(20,10,30,0.16)"; g.fillRect(cx + tw * 0.28, tTop, tw * 0.3, torsoH);
  g.fillStyle = "rgba(255,255,255,0.13)"; g.fillRect(cx - tw * 0.44, tTop + 20, tw * 0.1, torsoH - 60);
  g.restore();
  rr(g, cx - tw / 2, tTop, tw, torsoH, 34); g.lineWidth = W; g.strokeStyle = INKC; g.stroke();
  // kerah (terlihat bila tanpa syal)
  if (!L.scarf) for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(cx, tTop + 4); g.lineTo(cx + s2 * 52, tTop + 2); g.lineTo(cx + s2 * 26, tTop + 58); g.closePath(); fillInk(g, "#f4f1ea", 6); }
  // saku samping
  for (const s2 of [-1, 1]) line(g, [[cx + s2 * tw * 0.18 - 22, hip - 80], [cx + s2 * tw * 0.18 + 22, hip - 80]], 5, "rgba(36,23,38,0.55)");
  if (L.coat) { line(g, [[cx, tTop + 30], [cx, hip - 10]], 6); }
  // kancing
  if (!L.coat) for (let i = 0; i < 4; i++) circle(g, cx + tw * 0.16, tTop + 95 + i * 45 * (torsoH / 280), 8, "#f0b43a", 4);
  if (L.pocket) { rr(g, cx + tw * 0.06, tTop + torsoH * 0.62, tw * 0.3, torsoH * 0.2, 6); fillInk(g, L.jacket, 6); }
  if (L.badge) { circle(g, cx - tw * 0.26, tTop + 90, 16, "#2f5fa8", 5); circle(g, cx - tw * 0.26, tTop + 90, 6, "#ffffff", 0); }
  // sabuk
  rr(g, cx - tw / 2 + 4, hip - 42, tw - 8, 26, 4); fillInk(g, "#22202a", 5);
  rr(g, cx - 16, hip - 44, 32, 30, 4); fillInk(g, "#f0b43a", 5);
  // syal bergaris
  if (L.scarf) {
    const [c1, c2] = L.scarf, sy = tTop - 6;
    g.save(); rr(g, cx - tw * 0.55, sy, tw * 1.1, 48, 18); g.clip();
    for (let x = cx - tw * 0.6; x < cx + tw * 0.6; x += 24) { g.fillStyle = Math.round((x - cx) / 24) % 2 ? c2 : c1; g.fillRect(x, sy, 24, 48); }
    g.restore(); rr(g, cx - tw * 0.55, sy, tw * 1.1, 48, 18); g.lineWidth = W; g.strokeStyle = INKC; g.stroke();
    const tx = cx - 30, tl = torsoH * 0.55;
    g.save(); rr(g, tx - 20, sy + 30, 44, tl, 8); g.clip();
    for (let y = sy + 30; y < sy + 30 + tl; y += 22) { g.fillStyle = Math.round((y - sy) / 22) % 2 ? c2 : c1; g.fillRect(tx - 22, y, 48, 22); }
    g.restore(); rr(g, tx - 20, sy + 30, 44, tl, 8); g.lineWidth = W; g.strokeStyle = INKC; g.stroke();
  }
  arm(g, cx - tw / 2 - 2, tTop + 34, aL, aLen, L.jacket, aw);
  arm(g, cx + tw / 2 + 2, tTop + 34, aR, aLen, L.jacket, aw);
  // benda di tangan kanan: obor / pedang
  const hx = cx + tw / 2 + 2 - Math.sin(aR) * (aLen + 6), hy = tTop + 34 + Math.cos(aR) * (aLen + 6);
  if (o.pose === "torch") {
    line(g, [[hx, hy + 30], [hx + 6, hy - 150]], 16, "#6b4426");
    g.beginPath(); g.moveTo(hx - 34, hy - 150); g.quadraticCurveTo(hx - 30, hy - 230 - 18 * (o.wave ?? 0), hx + 6, hy - 290); g.quadraticCurveTo(hx + 44, hy - 220, hx + 40, hy - 150); g.closePath(); fillInk(g, "#ff8a1e", 6);
    g.beginPath(); g.moveTo(hx - 14, hy - 152); g.quadraticCurveTo(hx - 8, hy - 210, hx + 6, hy - 235); g.quadraticCurveTo(hx + 22, hy - 200, hx + 22, hy - 152); g.closePath(); g.fillStyle = "#ffe066"; g.fill();
  }
  if (o.pose === "sword") {
    const dx = -Math.sin(aR), dy = Math.cos(aR);
    line(g, [[hx, hy], [hx + dx * 250, hy + dy * 250]], 18, INKC); line(g, [[hx, hy], [hx + dx * 246, hy + dy * 246]], 9, "#dfe6ee");
    line(g, [[hx - dy * 40, hy + dx * 40], [hx + dy * 40, hy - dx * 40]], 14, "#c9932e");
  }
  // kepala
  const hcy = tTop - headR * 0.82 + (walking ? 0 : 0);
  if (L.head === "hijab") {
    g.beginPath(); g.ellipse(cx, hcy + headR * 0.12, headR * 1.12, headR * 1.18, 0, 0, Math.PI * 2); fillInk(g, L.hijab ?? "#c25a7a");
    g.beginPath(); g.moveTo(cx - headR * 0.95, hcy + headR * 0.6); g.quadraticCurveTo(cx, hcy + headR * 1.7, cx + headR * 0.95, hcy + headR * 0.6); fillInk(g, L.hijab ?? "#c25a7a");
    g.beginPath(); g.ellipse(cx, hcy + headR * 0.15, headR * 0.82, headR * 0.86, 0, 0, Math.PI * 2); fillInk(g, skin, 6);
    if (!o.back) face(g, cx, hcy + headR * 0.05, headR * 0.85, o.face, !!o.blink, skin, false, o.talk ?? 0);
    else { g.beginPath(); g.ellipse(cx, hcy + headR * 0.15, headR * 0.82, headR * 0.86, 0, 0, Math.PI * 2); fillInk(g, L.hijab ?? "#c25a7a", 6); }
    g.restore(); return;
  }
  // telinga
  for (const s of [-1, 1]) circle(g, cx + s * headR * 0.98, hcy + headR * 0.12, headR * 0.17, skin, 7);
  circle(g, cx, hcy, headR, skin);
  g.save(); g.globalAlpha = 0.18; g.beginPath(); g.ellipse(cx + headR * 0.45, hcy + headR * 0.35, headR * 0.35, headR * 0.5, -0.4, 0, Math.PI * 2); g.fillStyle = "#c98a6a"; g.fill(); g.restore();
  if (L.head === "hair") {
    g.beginPath(); g.arc(cx, hcy, headR, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(cx + headR * 0.4, hcy - headR * 0.35, cx, hcy - headR * 0.42); g.quadraticCurveTo(cx - headR * 0.5, hcy - headR * 0.35, cx - headR, hcy - headR * 0.05); fillInk(g, L.hair ?? "#2a1a12");
  } else if (L.head === "crown") {
    g.beginPath(); g.arc(cx, hcy, headR, Math.PI * 1.0, Math.PI * 2.0); g.closePath(); fillInk(g, L.hair ?? "#2a1a12");
    const cy0 = hcy - headR * 0.72;
    g.beginPath(); g.moveTo(cx - headR * 0.8, cy0 + 40); g.lineTo(cx - headR * 0.85, cy0 - 70); g.lineTo(cx - headR * 0.42, cy0 - 20); g.lineTo(cx, cy0 - 95); g.lineTo(cx + headR * 0.42, cy0 - 20); g.lineTo(cx + headR * 0.85, cy0 - 70); g.lineTo(cx + headR * 0.8, cy0 + 40); g.closePath(); fillInk(g, "#f2c33a");
    for (const [x, c] of [[-0.45, "#e2453c"], [0, "#2f8fd0"], [0.45, "#2e9e4f"]] as const) circle(g, cx + headR * x, cy0 + 8, 13, c, 4);
  } else if (L.head === "helmet") {
    g.beginPath(); g.arc(cx, hcy - headR * 0.05, headR * 1.06, Math.PI * 1.0, Math.PI * 2.0); g.closePath(); fillInk(g, "#9aa3ad");
    rr(g, cx - headR * 1.12, hcy - headR * 0.12, headR * 2.24, headR * 0.2, 8); fillInk(g, "#7d858f");
    line(g, [[cx, hcy - headR * 1.08], [cx, hcy - headR * 1.4]], 12, INKC); circle(g, cx, hcy - headR * 1.45, 16, "#d23b35", 5);
  } else blangkon(g, cx, hcy - headR * 1.02, headR);
  if (!o.back) face(g, cx, hcy + headR * 0.08, headR, o.face, !!o.blink, skin, L.moustache, o.talk ?? 0);
  else if (L.head !== "helmet" && L.head !== "crown" && L.head !== "hair") { g.beginPath(); g.arc(cx, hcy + headR * 0.15, headR * 0.92, 0, Math.PI * 2); fillInk(g, "#8a4a24", 7); }
  g.restore();
}
