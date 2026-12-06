// Animal and prop drawings on the 600x1000 card canvas (soles at y = 975), in the toon.ts ink style.
import * as THREE from "three";
import { Pen, INK, mix, shade } from "./lib/toon";
import { Sprite } from "./engine";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const rotPts = (pts: P2[], cx: number, cy: number, a: number): P2[] => pts.map(([x, y]) => { const c = Math.cos(a), s = Math.sin(a); return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; });

export type Mood = "neutral" | "smug" | "shock" | "happy" | "angry" | "dazed";

// ---------------- emu (side view, facing +x) ----------------
/** phase: run cycle (radians); run 0 = standing, 1 = full sprint; blink 0..1 */
export const emu = (p: Pen, o: { phase?: number; run?: number; mood?: Mood; blink?: number; seed?: number; peck?: number } = {}) => {
  const { phase = 0, run = 0, mood = "neutral", blink = 0, seed = 1, peck = 0 } = o;
  const body = ["#6e4e36", "#634632", "#7a573c"][seed % 3], dark = shade(body, 0.68), skin = "#8fa2bb", leg = "#70737c";
  const bob = -14 * run * Math.abs(Math.sin(phase)), lean = rad(-10 * run);
  const hip: P2 = [262, 640 + bob];
  // legs: bird legs, the "knee" we see is the ankle, bending backwards
  const leg1 = (ph: number, far: boolean) => {
    const sw = Math.sin(ph) * run, lift = Math.max(0, Math.cos(ph)) * run;
    const foot: P2 = [hip[0] + 40 + 150 * sw, 975 - 95 * lift];
    const ank: P2 = [(hip[0] + foot[0]) / 2 - 70 - 30 * run, (hip[1] + foot[1]) / 2 + 30];
    const col = far ? shade(leg, 0.7) : leg;
    p.stroke([hip, ank, foot], 34, INK); p.stroke([hip, ank, foot], 18, col);
    // three toes forward
    for (const a of [-12, 4, 20]) { const e: P2 = [foot[0] + 52 * Math.cos(rad(a)), foot[1] + 10 * Math.sin(rad(a)) - 2]; p.stroke([foot, e], 20, INK); p.stroke([foot, e], 9, col); }
  };
  leg1(phase + Math.PI, true);
  // shaggy body: a blob with a jagged lower edge
  const bc: P2 = [250, 540 + bob], pts: P2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = rad(-200 + (i / 40) * 360), jag = Math.sin(a) > 0.1 ? (i % 2 ? 22 : -6) : 0;
    pts.push([bc[0] + (182 + jag * 0.4) * Math.cos(a), bc[1] + (128 + jag) * Math.sin(a)]);
  }
  const bp = rotPts(pts, bc[0], bc[1], lean);
  p.poly(bp, body, 12);
  p.clip(bp, () => {
    p.ell(bc[0] + 30, bc[1] + 90, 230, 80, dark, 0);
    for (let i = 0; i < 9; i++) { const x = 120 + i * 32, y = 470 + ((i * 37) % 60) + bob; p.stroke([[x, y], [x - 16, y + 46]], 7, shade(body, 0.55)); }
  });
  // tail tuft
  p.poly(rotPts([[78, 500 + bob], [20, 470 + bob], [44, 528 + bob], [12, 560 + bob], [84, 560 + bob]], bc[0], bc[1], lean), dark, 10);
  leg1(phase, false);
  // neck and head; running pushes the head forward and down; peck dips it
  const neckBase: P2 = [385, 470 + bob];
  const hx = 455 + 60 * run + 40 * peck, hy = 175 + 120 * run + 330 * peck + bob;
  const mid: P2 = [(neckBase[0] + hx) / 2 + 26, (neckBase[1] + hy) / 2 + 10];
  p.line([neckBase, mid, [hx - 10, hy + 30]], skin, 50);
  p.ell(hx, hy, 58, 46, skin, 12);
  p.poly([[hx + 40, hy - 10], [hx + 118, hy + 10], [hx + 40, hy + 26]], "#3b3330", 10);
  p.stroke([[hx + 44, hy + 9], [hx + 104, hy + 11]], 4, INK);
  // eye
  const ex = hx + 6, ey = hy - 10, big = mood === "shock" ? 1.35 : 1;
  p.ell(ex, ey, 20 * big, 22 * big, "#ffffff", 7);
  if (blink > 0.5) p.stroke([[ex - 18, ey + 2], [ex + 18, ey + 2]], 7, INK);
  else {
    p.dot(ex + 6, ey + 2, 9 * big, INK);
    if (mood === "smug") { p.poly([[ex - 24, ey - 26], [ex + 24, ey - 26], [ex + 24, ey - 2], [ex - 24, ey - 6]], skin, 0); p.stroke([[ex - 22, ey - 5], [ex + 22, ey - 1]], 7, INK); }
    if (mood === "angry") p.stroke([[ex - 22, ey - 34], [ex + 22, ey - 18]], 8, INK);
  }
  // hair tuft on the crown
  p.stroke([[hx - 30, hy - 36], [hx - 52, hy - 70]], 6, shade(body, 0.6)); p.stroke([[hx - 14, hy - 42], [hx - 22, hy - 80]], 6, shade(body, 0.6));
};

// ---------------- rabbit ----------------
const FUR = [["#d9cbbb", "#b89f86"], ["#f3efe8", "#cfc6bb"], ["#a37a58", "#7a573c"], ["#9a9590", "#6f6a66"], ["#2f2a2c", "#1d191b"]];
/** side view facing +x; leap 0 = sitting, 1 = stretched mid-hop */
export const rabbitSide = (p: Pen, o: { leap?: number; mood?: Mood; blink?: number; fur?: number; chew?: number } = {}) => {
  const { leap = 0, mood = "neutral", blink = 0, fur = 0, chew = 0 } = o;
  const [c, d] = FUR[fur % FUR.length], inner = "#f2a7b0";
  const a = rad(-14 * leap), cx = 280, cy = 760;
  p.rot = [a, cx, cy];
  // back foot (stretched behind on a leap)
  p.ell(200 - 70 * leap, 925 - 40 * leap, 120, 36, d, 12);
  p.ell(250, 760, 195 - 0 * leap, 150 - 30 * leap, c, 12);
  p.ell(80 - 40 * leap, 720, 50, 46, "#ffffff", 11);
  p.ell(460 + 30 * leap, 905 - 60 * leap, 34, 62, c, 11);
  // ears
  const ear = (dx: number, ang: number, back: boolean) => {
    p.ell(400 + dx, 400, 44, 165, back ? d : c, 12, 0, 360, rad(ang));
    if (!back) p.ell(400 + dx, 410, 20, 120, inner, 0, 0, 360, rad(ang));
  };
  ear(-40, -24 - 20 * leap, true); ear(0, -12 - 25 * leap, false);
  p.ell(440, 620, 112, 96, c, 12);
  p.ell(500, 662, 40, 30 + 6 * chew, mix(c, "#ffffff", 0.4), 0);
  p.dot(546, 632, 12, inner);
  if (blink > 0.5) p.stroke([[452, 604], [490, 604]], 8, INK);
  else if (mood === "happy") p.arc(472, 612, 20, 16, 200, 340, 8, INK);
  else {
    p.ell(474, 600, 15, 18, INK, 0);
    p.dot(479, 593, 4.5, "#ffffff");
    if (mood === "angry") p.stroke([[440, 560], [500, 584]], 9, INK);
  }
  if (mood === "angry" || mood === "shock") { p.poly([[512, 690], [532, 690], [530, 722], [514, 722]], "#ffffff", 5); }
  p.rot = null;
};
/** front view (charging at the camera) */
export const rabbitFront = (p: Pen, o: { mood?: Mood; blink?: number; fur?: number; bounce?: number } = {}) => {
  const { mood = "angry", blink = 0, fur = 0, bounce = 0 } = o;
  const [c, d] = FUR[fur % FUR.length], inner = "#f2a7b0", y = -40 * bounce;
  p.ell(190, 950, 85, 32, d, 11); p.ell(410, 950, 85, 32, d, 11);
  p.ell(300, 790 + y, 190, 170, c, 12);
  p.ell(300, 840 + y, 110, 110, mix(c, "#ffffff", 0.35), 0);
  for (const s of [-1, 1]) { p.ell(300 + 95 * s, 330 + y, 48, 175, c, 12, 0, 360, rad(12 * s)); p.ell(300 + 95 * s, 345 + y, 22, 125, inner, 0, 0, 360, rad(12 * s)); }
  p.ell(300, 560 + y, 150, 128, c, 12);
  p.ell(300, 615 + y, 70, 48, mix(c, "#ffffff", 0.45), 0);
  p.dot(300, 588 + y, 15, inner);
  p.poly([[284, 640 + y], [316, 640 + y], [314, 682 + y], [286, 682 + y]], "#ffffff", 5);
  p.stroke([[300, 640 + y], [300, 680 + y]], 4, INK);
  for (const s of [-1, 1]) {
    const ex = 300 + 62 * s, ey = 530 + y;
    if (blink > 0.5) { p.stroke([[ex - 20, ey], [ex + 20, ey]], 8, INK); continue; }
    if (mood === "happy") { p.arc(ex, ey + 6, 20, 16, 200, 340, 8, INK); continue; }
    p.ell(ex, ey, 17, 21, INK, 0); p.dot(ex + 5 * s, ey - 7, 5, "#ffffff");
    if (mood === "angry") p.stroke([[ex - 28 * s, ey - 46], [ex + 22 * s, ey - 28]], 10, INK);
  }
  // whiskers
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) p.stroke([[300 + 46 * s, 610 + y + k * 10], [300 + 130 * s, 596 + y + k * 22]], 4, INK);
};

// ---------------- moth (top view, centred on cx, cy, wingspan ~ 4.2 * s) ----------------
export const moth = (p: Pen, cx: number, cy: number, s: number, o: { flap?: number; dazed?: boolean } = {}) => {
  const { flap = 0, dazed = false } = o, w = "#b29a78", wd = "#8a7458", k = 1 - 0.55 * Math.abs(flap);
  const ol = Math.max(3, s * 0.12);
  for (const sx of [-1, 1]) {
    p.poly([[cx, cy - 0.2 * s], [cx + sx * 2.1 * s * k, cy - 1.0 * s], [cx + sx * 2.0 * s * k, cy + 0.4 * s], [cx + sx * 0.3 * s, cy + 0.5 * s]], w, ol);
    p.poly([[cx + sx * 0.2 * s, cy + 0.4 * s], [cx + sx * 1.3 * s * k, cy + 0.7 * s], [cx + sx * 0.9 * s * k, cy + 1.5 * s], [cx + sx * 0.15 * s, cy + 1.1 * s]], wd, ol);
    p.dot(cx + sx * 1.1 * s * k, cy - 0.35 * s, 0.22 * s, shade(w, 0.6));
    p.stroke([[cx + sx * 0.12 * s, cy - 0.85 * s], [cx + sx * 0.55 * s, cy - 1.6 * s]], ol * 0.8, INK);
  }
  p.ell(cx, cy + 0.35 * s, 0.26 * s, 0.95 * s, "#6e5a44", ol);
  p.ell(cx, cy - 0.68 * s, 0.24 * s, 0.22 * s, "#6e5a44", ol);
  if (dazed) for (const sx of [-1, 1]) { const ex = cx + sx * 0.1 * s, ey = cy - 0.7 * s, r = 0.07 * s; p.stroke([[ex - r, ey - r], [ex + r, ey + r]], ol * 0.6, "#fff"); p.stroke([[ex - r, ey + r], [ex + r, ey - r]], ol * 0.6, "#fff"); }
};

// ---------------- fx (600x1000 canvas) ----------------
export const fxDust = (p: Pen, t: number, seed = 1) => {
  for (let i = 0; i < 6; i++) {
    const a = rad(190 + i * 32 + seed * 13), d = 60 + 220 * t, r = (70 + 30 * ((i + seed) % 3)) * (0.6 + 0.6 * t);
    p.ell(300 + d * Math.cos(a), 860 + d * 0.5 * Math.sin(a), r, r * 0.8, `rgba(214,170,120,${(0.95 * (1 - t)).toFixed(3)})`, 0);
  }
};
export const fxFlash = (p: Pen, k: number) => {
  const pts: P2[] = []; for (let i = 0; i < 16; i++) { const r = i % 2 ? 80 : 240 * (0.8 + 0.2 * k); const a = rad(i * 22.5 + k * 30); pts.push([300 + r * Math.cos(a), 500 + r * 0.7 * Math.sin(a)]); }
  p.poly(pts, "#ffd25a", 0); p.ell(300, 500, 90, 66, "#fff7d0", 0);
};
export const fxSpark = (p: Pen, k: number) => {
  for (let i = 0; i < 9; i++) { const a = rad(i * 40 + k * 70), r0 = 60, r1 = 160 + 120 * k; p.stroke([[300 + r0 * Math.cos(a), 500 + r0 * Math.sin(a)], [300 + r1 * Math.cos(a + 0.2), 500 + r1 * Math.sin(a + 0.2)]], 18 * (1 - k * 0.6), "#fff27a"); }
  p.ell(300, 500, 70 * (1 - k), 70 * (1 - k), "#ffffff", 0);
};
export const fxSpeed = (p: Pen) => { for (let i = 0; i < 7; i++) { const y = 250 + i * 95, x0 = 40 + (i * 53) % 120; p.stroke([[x0, y], [x0 + 260 + (i % 3) * 60, y]], 12, "rgba(255,255,255,0.9)"); } };

// ---------------- helpers ----------------
const right = new THREE.Vector3(), fw = new THREE.Vector3();
/** true when a velocity (vx, vz) points to screen-left, so a +x-facing card must be mirrored */
export const flipFor = (cam: THREE.Camera, vx: number, vz: number) => {
  cam.getWorldDirection(fw); right.set(-fw.z, 0, fw.x);
  return vx * right.x + vz * right.z < 0;
};
export const blinkAt = (t: number, seed: number) => { const per = 0.6 + ((seed * 0.37) % 1.6), ph = (t + seed * 0.71) % per; return ph < 0.13 ? 1 : 0; };
export const quant = (x: number, n: number) => Math.round(x * n) / n;
export type { Sprite };
