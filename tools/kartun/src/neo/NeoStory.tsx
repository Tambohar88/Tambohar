// NEO AI STUDIO · cerita kartun 3D berbasis DATA: aplikasi NEO menyusun adegan (lokasi, kamera, tokoh, label),
// komponen ini menerjemahkannya menjadi dunia 3D + kamera + tokoh + teks. Tidak perlu menulis kode per video.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, interpolate } from "remotion";
import { ToonCanvas, Story, Sprite, Poses, Shot, V3, smooth, lerp3, lerp, clamp01, FPS, rng } from "../cartoon/engine";
import { drawTokoh, Face, Look, Pose } from "./tokoh";
import { blinkAt, quant } from "../cartoon/critters";
import { NOINK } from "../cartoon/lib/ink";
import { Pop, Tag, Hook } from "../shorts/Kit3D";
import { sans } from "../VoxFrames";
import { buildPlaces, Place } from "./places";
import { penguin, sailShip, boat, stoneFigure, chest, horse, campfire, torchPost, banner, warTent } from "./props";
import type { Act, CamId, K3dScene, Mood, NeoStoryProps, PlaceId, PropId, Role, TagColor } from "./types";

const HUMAN_H = 2.3;

// ---------------- tokoh ----------------
const SK = ["#ffe6d2", "#f7d2b0", "#eec29a", "#d9a47a"];
const ROLE: Record<Exclude<Role, "penguin">, (v: number) => Look> = {
  penjelajah: (v) => ({ jacket: ["#f5c22e", "#ef8a2a", "#e2513c"][v % 3], pants: "#3b5b9a", shoes: "#6b4a2e", scarf: ["#2fb3b3", "#ffffff"], pocket: true, badge: true, skin: SK[v % 4] }),
  pelaut: (v) => ({ jacket: "#1f2f5a", pants: "#1f2f5a", shoes: "#6b4a2e", scarf: ["#e0302c", "#ffffff"], skin: SK[(v + 1) % 4], moustache: v % 3 === 2 }),
  perwira: (v) => ({ jacket: "#1a2550", pants: "#1a2550", shoes: "#3a2418", scarf: ["#e0302c", "#ffffff"], moustache: true, skin: SK[v % 4] }),
  ilmuwan: (v) => ({ jacket: "#f4f4f0", pants: "#4a4f5a", shoes: "#3a2a20", coat: true, scarf: ["#2f5fa8", "#ffffff"], skin: SK[(v + 2) % 4] }),
  warga: (v) => ({ jacket: ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a"][v % 5], pants: "#3b3f52", shoes: "#4a3426", scarf: null, skin: SK[v % 4] }),
  wanita: (v) => ({ jacket: ["#c25a7a", "#5a8fc2", "#d9a441"][v % 3], pants: "#3b3f52", shoes: "#5a3b2a", head: "hijab", hijab: ["#e07a9a", "#4a7fc2", "#2e9e8f"][v % 3], skin: SK[(v + 1) % 4] }),
  anak: (v) => ({ jacket: ["#f08a2c", "#4aa0d9", "#7fbf4a"][v % 3], pants: "#3b5b9a", shoes: "#f4f1ea", kid: true, scarf: ["#f5c22e", "#ffffff"], skin: SK[v % 4] }),
  tentara: (v) => ({ jacket: "#5b6844", pants: "#4a5236", shoes: "#3b2b1f", scarf: null, moustache: v % 4 === 1, skin: SK[v % 4] }),
  raja: (v) => ({ jacket: ["#c9932e", "#7a2a6a"][v % 2], pants: "#5a2a2a", shoes: "#3a2418", coat: true, scarf: ["#d23b35", "#f2c33a"], head: "crown", moustache: v % 2 === 0, skin: SK[(v + 1) % 4] }),
  ratu: (v) => ({ jacket: ["#b0306a", "#5a3a9a"][v % 2], pants: "#5a2a4a", shoes: "#3a2418", head: "hijab", hijab: ["#f2c33a", "#e07a9a"][v % 2], scarf: null, skin: SK[v % 4] }),
  pengawal: (v) => ({ jacket: ["#8a2a2a", "#2a4a8a"][v % 2], pants: "#3a3a3a", shoes: "#2a1d1a", head: "helmet", scarf: null, moustache: v % 3 === 0, skin: SK[(v + 2) % 4] }),
};
const MOOD: Record<Mood, Face> = { netral: "neutral", senang: "smile", tertawa: "laugh", kaget: "shock", serius: "stern", cemas: "nervous", sedih: "sad", bingung: "dazed", marah: "angry", takut: "nervous" };
const TAG_COL: Record<TagColor, [string, string]> = { merah: ["#E3262B", "#ffffff"], kuning: ["#FFD23F", "#1C0609"], hijau: ["#2E9E4F", "#ffffff"], hitam: ["#1C0609", "#F5EFE4"] };

// ---------------- kamera ----------------
type Key = { pos: V3; look: V3; fov: number; roll?: number };
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
function camFor(cam: CamId, P: Place, lead: number, n: number, seed: number): { from: Key; to: Key; cInf: number; focus?: V3 } {
  const S = P.stage, up = P.up ?? 0, side = seed % 2 ? 1 : -1, half = Math.max(0, n - 1) * 0.55 + 0.75, spread = Math.max(0, half / 0.18 - 4.5);
  switch (cam) {
    case "dekat":
      return { from: { pos: add(S, [lead + 0.28 * side, 1.5, 3.6]), look: add(S, [lead, 1.38, 0]), fov: 33 }, to: { pos: add(S, [lead + 0.22 * side, 1.5, 3.15]), look: add(S, [lead, 1.4, 0]), fov: 32 }, cInf: 13, focus: add(S, [lead, 1.4, 0]) };
    case "sedang":
      return { from: { pos: add(S, [0.9 * side, 1.65, 5.2 + spread]), look: add(S, [0, 1.25, 0]), fov: 36 }, to: { pos: add(S, [0.7 * side, 1.62, 4.5 + spread]), look: add(S, [0, 1.28, 0]), fov: 35 }, cInf: 8, focus: add(S, [lead, 1.6, 0]) };
    case "udara":
      return { from: { pos: add(S, [3 * side, 19 + up, 24]), look: add(S, [0, 0, -12]), fov: 40 }, to: { pos: add(S, [2 * side, 15 + up, 19]), look: add(S, [0, 0, -12]), fov: 40 }, cInf: 0 };
    case "orbit": {
      const a0 = -0.45 * side, a1 = 0.45 * side, r = 8 + spread;
      return { from: { pos: add(S, [Math.sin(a0) * r, 2.3, Math.cos(a0) * r]), look: add(S, [0, 1.3, 0]), fov: 36 }, to: { pos: add(S, [Math.sin(a1) * r, 2.6, Math.cos(a1) * r]), look: add(S, [0, 1.3, 0]), fov: 36 }, cInf: 5, focus: add(S, [0, 1.4, 0]) };
    }
    case "geser":
      return { from: { pos: add(S, [-2.4, 1.7, 6.5 + spread * 0.5]), look: add(S, [-1.8, 1.3, 0]), fov: 36 }, to: { pos: add(S, [2.4, 1.7, 6.5 + spread * 0.5]), look: add(S, [1.8, 1.3, 0]), fov: 36 }, cInf: 4, focus: add(S, [0, 1.4, 0]) };
    case "naik":
      return { from: { pos: add(S, [0.3, 1.1, 6.5]), look: add(S, [0, 1.5, 0]), fov: 38 }, to: { pos: add(S, [0.3, 6 + up * 0.6, 13]), look: add(S, [0, 2 + up, -24]), fov: 40 }, cInf: 0 };
    case "ekstrim":
      return { from: { pos: add(S, [lead + 0.12 * side, 1.58, 2.9]), look: add(S, [lead, 1.52, 0]), fov: 28 }, to: { pos: add(S, [lead + 0.08 * side, 1.58, 2.6]), look: add(S, [lead, 1.52, 0]), fov: 27 }, cInf: 16, focus: add(S, [lead, 1.6, 0]) };
    case "rendah":
      return { from: { pos: add(S, [1.1 * side, 0.32, 5.4 + spread * 0.6]), look: add(S, [0, 2.1 + up * 0.3, 0]), fov: 42 }, to: { pos: add(S, [0.7 * side, 0.36, 4.7 + spread * 0.6]), look: add(S, [0, 2.2 + up * 0.3, 0]), fov: 42 }, cInf: 5, focus: add(S, [lead, 1.5, 0]) };
    case "tinggi":
      return { from: { pos: add(S, [1.6 * side, 8.5, 7.5 + spread * 0.5]), look: add(S, [0, 0.5, -0.5]), fov: 38 }, to: { pos: add(S, [1.1 * side, 7.4, 6.6 + spread * 0.5]), look: add(S, [0, 0.6, -0.5]), fov: 38 }, cInf: 3 };
    case "ikut":
      return { from: { pos: add(S, [0.5 * side, 1.9, 4.6 + spread * 0.4]), look: add(S, [0, 1.3, -8]), fov: 40 }, to: { pos: add(S, [0.5 * side, 1.9, 4.6 + spread * 0.4]), look: add(S, [0, 1.3, -8]), fov: 40 }, cInf: 3 };
    case "dolly-in":
      return { from: { pos: add(S, [0.5 * side, 1.9, 11 + spread]), look: add(S, [lead, 1.3, 0]), fov: 38 }, to: { pos: add(S, [0.2 * side, 1.55, 3.3]), look: add(S, [lead, 1.42, 0]), fov: 33 }, cInf: 10, focus: add(S, [lead, 1.4, 0]) };
    case "dolly-out":
      return { from: { pos: add(S, [0.2 * side, 1.55, 3.2]), look: add(S, [lead, 1.42, 0]), fov: 33 }, to: { pos: add(S, [0.6 * side, 2.6, 13 + spread]), look: add(S, [0, 1.6 + up * 0.3, -6]), fov: 40 }, cInf: 4, focus: add(S, [lead, 1.4, 0]) };
    case "pan":
      return { from: { pos: add(S, [0, 1.8, 7.5 + spread * 0.5]), look: add(S, [-7 * side, 1.6, -6]), fov: 40 }, to: { pos: add(S, [0, 1.8, 7.5 + spread * 0.5]), look: add(S, [2 * side, 1.4, -4]), fov: 40 }, cInf: 3 };
    case "tilt":
      return { from: { pos: add(S, [0.6 * side, 1.3, 6.5]), look: add(S, [0, 0.2, 0]), fov: 40 }, to: { pos: add(S, [0.6 * side, 1.3, 6.5]), look: add(S, [0, 5 + up, -16]), fov: 40 }, cInf: 0 };
    case "bahu":
      return { from: { pos: add(S, [0.6, 1.78, 5.0]), look: add(S, [-0.12, 1.45, -1.2]), fov: 34 }, to: { pos: add(S, [0.52, 1.75, 4.7]), look: add(S, [-0.12, 1.45, -1.2]), fov: 33 }, cInf: 9, focus: add(S, [0, 1.5, -1.2]) };
    case "lebar":
    default:
      { const far = n === 0 ? 12 : 0;
      return { from: { pos: add(S, [1.2 * side, 2.4 + far * 0.25, 11 + spread * 0.5 + far]), look: add(S, [0, 1.7 + up * 0.45, -10]), fov: 40 }, to: { pos: add(S, [0.8 * side, 2.1 + far * 0.2, 9 + spread * 0.5 + far * 0.85]), look: add(S, [0, 1.6 + up * 0.45, -10]), fov: 39 }, cInf: 2 }; }
  }
}

// ---------------- salju ----------------
const snowField = () => {
  const n = 2600, pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
  const r = rng(77);
  for (let i = 0; i < n; i++) { seed[i * 3] = r() * 60 - 30; seed[i * 3 + 1] = r() * 30; seed[i * 3 + 2] = r() * 40 - 30; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  m.layers.set(NOINK); m.frustumCulled = false;
  return { m, update(t: number, c: V3) { for (let i = 0; i < n; i++) { const y = ((seed[i * 3 + 1] - t * 2.2) % 30 + 30) % 30; pos[i * 3] = c[0] + seed[i * 3] + Math.sin(t * 0.8 + i) * 0.6; pos[i * 3 + 1] = y; pos[i * 3 + 2] = c[2] + seed[i * 3 + 2]; } g.attributes.position.needsUpdate = true; } };
};

// ---------------- objek cerita per adegan ----------------
const WATER: PlaceId[] = ["pantai", "pantai-karang", "laut", "es-kapal"];
const SLOTS: [number, number][] = [[3.3, -1.8], [-3.5, -2.4], [5.6, -4.2], [-6, -5]];
/** bangun objek cerita satu adegan di sekitar panggung lokasinya; disembunyikan di luar adegan itu */
const buildProps = (root: THREE.Group, S: V3, place: PlaceId, ids: PropId[]) => {
  const g = new THREE.Group(), ticks: ((t: number) => void)[] = [];
  let slot = 0;
  const next = (): V3 => { const [x, z] = SLOTS[slot++ % SLOTS.length]; return [S[0] + x, S[1], S[2] + z]; };
  for (const id of ids) {
    if (id === "kapal") {
      if (!WATER.includes(place)) continue;
      sailShip(g, [S[0] + 16, place === "laut" ? -1.6 : 0, S[2] - 34], -0.5, 0.9);
    } else if (id === "perahu") boat(g, next(), -0.6, 0.9);
    else if (id === "batu-orang") { const q = next(); stoneFigure(g, q, q[0] > S[0] ? -0.5 : 0.5, 1.1); }
    else if (id === "peti") { const q = next(); chest(g, q, q[0] > S[0] ? -0.4 : 0.4); }
    else if (id === "kuda" || id === "kuda-putih") { const q = next(); horse(g, q, q[0] > S[0] ? Math.PI + 0.5 : -0.5, 1, id === "kuda-putih" ? "#f4f1ea" : "#8a5532", id === "kuda-putih" ? "#d8d2c4" : "#3a2418"); }
    else if (id === "api") { const f = campfire(g, next()); ticks.push(f.tick); }
    else if (id === "obor") for (const [x, z] of [[-2.6, -1.2], [2.6, -1.4], [-4.2, -4.5], [4.4, -4.8]] as const) { const o = torchPost(g, [S[0] + x, S[1], S[2] + z]); ticks.push(o.tick); }
    else if (id === "bendera") for (const [x, z, c] of [[-3.2, -3, "#d23b35"], [3.4, -3.6, "#f2c33a"]] as const) { const o = banner(g, [S[0] + x, S[1], S[2] + z], c, 5); ticks.push(o.tick); }
    else if (id === "tenda") for (const [x, z, r] of [[-5.5, -6, 0.4], [5.8, -7, -0.4]] as const) warTent(g, [S[0] + x, S[1], S[2] + z], "#d8c8a0", r);
  }
  g.visible = false; root.add(g);
  return { g, tick: (t: number) => ticks.forEach((k) => k(t)) };
};

/** kamera "ikut": tokoh berjalan menjauh (ke -z) dan kamera mengikuti dari belakang */
const trackZ = (k: K3dScene, u: number, dur: number) => (k.cam !== "ikut" ? 0 : -(k.cast[0]?.act === "lari" ? 7 : 3.6) * clamp01(u / dur));

const makeStory = (p: NeoStoryProps): Story => {
  const P = new Poses();
  const used = p.scenes.map((s) => s.k.place);
  let places: Map<string, Place>;
  const sprites: Sprite[] = [];
  const pengs: THREE.Group[] = [];
  let snow: ReturnType<typeof snowField>;
  let sceneProps: (ReturnType<typeof buildProps> | null)[] = [];
  const maxCast = Math.max(1, ...p.scenes.map((s) => s.k.cast.length));
  const fig = (L: Look, key: string, face: Face, pose: Pose, blink: number, x = 0, res = 1, talk = 0, back = false, wave = 0) => {
    const q = pose === "walk" || pose === "run" ? quant(x % 1, 8) : pose === "wave" ? quant(x, 4) : 0;
    const w = pose === "wave" ? q : quant(wave, 4);
    return P.get(`n${key}_${face}_${pose}_${blink}_${q}_${w}_${res}_${talk}_${back ? 1 : 0}`, (pen) => drawTokoh(pen.g, L, { face, pose, blink: !!blink, phase: q, wave: w, talk, back }), res);
  };
  // identitas tokoh tetap: tokoh bernama sama → tampilan sama di semua adegan
  const ids = new Map<string, number>(), perRole = new Map<string, number>();
  for (const s of p.scenes) for (const c of s.k.cast) if (c.name) { const id = c.who + ":" + c.name.toLowerCase(); if (!ids.has(id)) { const v = perRole.get(c.who) ?? 0; ids.set(id, v); perRole.set(c.who, v + 1); } }
  const variant = (c: { who: Role; name?: string }, i: number) => (c.name ? ids.get(c.who + ":" + c.name.toLowerCase()) ?? i : (perRole.get(c.who) ?? 0) + i);
  const crowd: Sprite[] = [];
  // mulut bicara: tokoh utama membuka-tutup mulut selama kata narasi diucapkan (bukan lip-sync fonem)
  const talkAt = (t: number) => {
    const c = p.cues.find((w) => t >= w.a && t < w.b);
    if (!c) return 0;
    const u = (t - c.a) / Math.max(0.08, c.b - c.a);
    return u > 0.85 ? 0 : Math.sin(u * Math.PI * Math.max(1, Math.round((c.b - c.a) / 0.16))) > 0.35 ? 2 : 1;
  };

  const scAt = (t: number) => p.scenes.find((s) => t >= s.a && t < s.b) ?? p.scenes[p.scenes.length - 1];
  const leadX = (n: number) => (n > 1 ? -((n - 1) / 2) * 1.1 : 0);

  return {
    frames: p.frames, bg: "#cfe3f2",
    build(root) {
      places = buildPlaces(root, used);
      sceneProps = p.scenes.map((s) => (s.k.props?.length ? buildProps(root, places.get(s.k.place)!.stage, s.k.place, s.k.props) : null));
      for (let i = 0; i < maxCast; i++) { const s = new Sprite(HUMAN_H); sprites.push(s); root.add(s.group); }
      if (p.scenes.some((s) => s.k.props?.includes("pasukan"))) for (let i = 0; i < 12; i++) { const s = new Sprite(HUMAN_H); crowd.push(s); root.add(s.group); }
      for (let i = 0; i < maxCast; i++) { const g = penguin(root, [0, 0, 0], 0, 0.55); g.visible = false; pengs.push(g); }
      snow = snowField(); root.add(snow.m);
    },
    update(t, cam) {
      sprites.forEach((s) => s.hide()); pengs.forEach((g) => (g.visible = false));
      const sc = scAt(t), k = sc.k, pl = places.get(k.place)!, S = pl.stage, u = t - sc.a, dur = sc.b - sc.a;
      places.forEach((q) => q.tick?.(t));
      const si = p.scenes.indexOf(sc);
      sceneProps.forEach((o, j) => { if (o) { o.g.visible = j === si; if (j === si) o.tick(t); } });
      snow.m.visible = !!k.snow; if (k.snow) snow.update(t, S);
      const n = k.cast.length, back = k.cam === "ikut", talkers = k.cast.some((c) => c.act === "bicara") ? k.cast.map((c) => c.act === "bicara") : k.cast.map((_, i) => i === 0 && !back);
      const dz = trackZ(k, u, dur);
      k.cast.forEach((c, i) => {
        let x0 = S[0] + (n > 1 ? (i - (n - 1) / 2) * 1.1 : 0), z0 = S[2] - (i % 2) * 0.5;
        let backI = back;
        if (k.cam === "bahu" && n >= 2) { if (i === 0) { x0 = S[0]; z0 = S[2] - 1.2; } else if (i === 1) { x0 = S[0] + 0.78; z0 = S[2] + 2.6; backI = true; } else { x0 = S[0] + (i % 2 ? -1.6 : 1.6); z0 = S[2] - 2.2; } }
        const y0 = S[1];
        const expr: Face = c.act === "kaget" ? "shock" : MOOD[c.mood] ?? "neutral";
        if (c.who === "penguin") {
          const g = pengs[i]; g.visible = true;
          const wx = c.act === "jalan" || c.act === "lari" ? -2.5 + 5 * clamp01(u / dur) : 0;
          g.position.set(x0 + wx, y0 + Math.abs(Math.sin(t * 8 + i)) * (c.act === "jalan" || c.act === "lambai" ? 0.08 : 0.02), z0);
          g.rotation.y = c.act === "jalan" || c.act === "lari" ? Math.PI / 2 : Math.sin(t * 1.3 + i) * 0.25; g.rotation.z = c.act === "jalan" ? Math.sin(t * 8 + i) * 0.12 : 0;
          return;
        }
        const o = ROLE[c.who](variant(c, i)), key = c.who + variant(c, i), s = sprites[i];
        const close = (["dekat", "ekstrim", "dolly-in", "bahu"].includes(k.cam) && i === 0) ? 2 : 1, bl = blinkAt(t, i * 3 + 1), tk = talkers[i] && !backI ? talkAt(t) : 0;
        const moving = c.act === "jalan" || c.act === "lari" || (c.act === "serang" && u > dur * 0.2) || (back && (c.act === "obor"));
        if (moving && !back) {
          const run = c.act === "lari" || c.act === "serang", dir = si % 2 ? -1 : 1, span = run ? 5.5 : 4;
          const x = x0 + dir * (-span / 2 + span * clamp01(u / dur));
          s.set(fig(o, key, expr as Face, c.act === "serang" ? "sword" : run ? "run" : "walk", bl, u * (run ? 3.2 : 1.8) + i * 0.37, close, tk, false, c.act === "serang" ? 0.5 + 0.5 * Math.sin(t * 7) : 0), x, z0, y0, dir < 0).face(cam);
        } else if (back && (c.act === "jalan" || c.act === "lari" || c.act === "obor" || c.act === "serang")) {
          const pose: Pose = c.act === "obor" ? "torch" : c.act === "serang" ? "sword" : c.act === "lari" ? "run" : "walk";
          s.set(fig(o, key, expr as Face, pose, bl, u * (c.act === "lari" ? 3.2 : 1.8) + i * 0.37, 1, 0, true, 0.5 + 0.5 * Math.sin(t * 11 + i)), x0, z0 + dz, y0).face(cam);
        } else {
          const pose: Pose = c.act === "lambai" ? "wave" : c.act === "kaget" ? "shock" : c.act === "duduk" ? "sit" : c.act === "bicara" ? "talk" : c.act === "tunjuk" ? "point" : c.act === "obor" ? "torch" : c.act === "serang" ? "sword" : c.act === "berlutut" ? "kneel" : "stand";
          const turned = c.act === "menoleh" && u > dur * 0.45;
          const hop = c.act === "kaget" ? 0.12 * Math.max(0, Math.sin(Math.min(1, u / 0.3) * Math.PI)) : c.act === "menoleh" ? 0.06 * Math.max(0, Math.sin(clamp01((u - dur * 0.45) / 0.25) * Math.PI)) : 0.012 * Math.sin(t * 2.1 + i * 1.7);
          const wv = c.act === "bicara" ? 0.5 + 0.5 * Math.sin(t * 2.6 + i) : c.act === "obor" ? 0.5 + 0.5 * Math.sin(t * 13 + i) : c.act === "serang" ? 0.5 + 0.5 * Math.sin(t * 6 + i) : 0.5 + 0.5 * Math.sin(t * 9 + i);
          s.set(fig(o, key, expr as Face, pose, bl, wv, close, tk, backI, wv), x0, z0, y0 + hop, turned).face(cam);
        }
      });
      // pasukan latar (prop "pasukan"): barisan prajurit yang ikut bergerak bersama tokoh
      crowd.forEach((c) => c.hide());
      if (k.props?.includes("pasukan")) {
        const act = k.cast[0]?.act ?? "jalan", pose: Pose = act === "obor" ? "torch" : act === "serang" ? "sword" : act === "lari" ? "run" : act === "jalan" || back ? "walk" : "stand";
        const dir = si % 2 ? -1 : 1, moveX = !back && (act === "jalan" || act === "lari" || act === "serang") ? dir * (-2 + 4 * clamp01(u / dur)) * (act === "jalan" ? 1 : 1.4) : 0;
        crowd.forEach((cs, j) => {
          const row = Math.floor(j / 4), col = j % 4;
          const x = S[0] + (col - 1.5) * 1.25 + (row % 2) * 0.6 + moveX, z = S[2] - 1.8 - row * 1.6 + (back ? dz : 0);
          const L = ROLE[j % 3 ? "tentara" : "pengawal"](j);
          cs.set(fig(L, "crowd" + (j % 3 ? "t" : "p") + (j % 4), (k.cast[0] ? MOOD[k.cast[0].mood] : "stern") as Face, pose, 0, u * 1.8 + j * 0.29, 1, 0, back, 0.5 + 0.5 * Math.sin(t * 11 + j)), x, z, S[1], dir < 0).face(cam);
        });
      }
    },
    shot(t): Shot {
      const sc = scAt(t), k = sc.k, pl = places.get(k.place)!, idx = p.scenes.indexOf(sc);
      const n = k.cast.length, lead = leadX(n);
      const c = camFor(k.cam, pl, k.cast[0]?.who === "penguin" ? lead : lead, n, idx);
      const ease = ["naik", "orbit", "geser", "pan", "tilt", "dolly-in", "dolly-out"].includes(k.cam) ? smooth : (x: number) => x;
      const uu = ease(clamp01((t - sc.a) / Math.max(0.5, sc.b - sc.a)));
      const tz = trackZ(k, t - sc.a, sc.b - sc.a), off: V3 = [0, 0, tz];
      return { pos: add(lerp3(c.from.pos, c.to.pos, uu), off), look: add(lerp3(c.from.look, c.to.look, uu), off), fov: lerp(c.from.fov, c.to.fov, uu), roll: k.cast.some((m) => m.act === "kaget") && k.cam === "dekat" ? 3 : 0, light: k.light, cInf: c.cInf, focus: c.focus };
    },
  };
};

// ---------------- teks di layar ----------------
const Subs: React.FC<{ cues: NeoStoryProps["cues"] }> = ({ cues }) => {
  const t = useCurrentFrame() / FPS;
  const c = cues.find((q) => t >= q.a && t < q.b);
  if (!c) return null;
  const k = interpolate(t - c.a, [0, 0.12], [0.85, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // kata aktif (kuning) dihitung dari panjang huruf tiap kata
  const words = c.text.split(/\s+/).filter(Boolean), tot = words.reduce((n, w) => n + w.length + 1, 0);
  let acc = 0; const at = clamp01((t - c.a) / Math.max(0.2, c.b - c.a)) * tot;
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 1220, textAlign: "center", transform: `scale(${k})`, fontFamily: sans, fontWeight: 900, fontSize: 80, lineHeight: 1.12, letterSpacing: "-0.01em" }}>
      {words.map((w, i) => { const a0 = acc; acc += w.length + 1; const on = at >= a0 && at < acc;
        return <span key={i} style={{ color: on ? "#FFD23F" : "#ffffff", WebkitTextStroke: "14px #1C0609", paintOrder: "stroke fill", display: "inline-block", margin: "0 10px", transform: on ? "scale(1.06)" : "none" }}>{w}</span>; })}
    </div>
  );
};

// ---------------- suasana: malam / hujan / badai (lapisan di atas dunia 3D) ----------------
const DROPS = (() => { const r = rng(31); return Array.from({ length: 150 }, () => [r(), r(), 0.7 + r() * 0.6] as const); })();
const Rain: React.FC<{ t: number; heavy: boolean }> = ({ t, heavy }) => (
  <>
    {DROPS.slice(0, heavy ? 150 : 90).map(([a, b, sp], i) => {
      const y = ((b * 2200 + t * (heavy ? 2600 : 1900) * sp) % 2200) - 140, x = a * 1300 - 110 - y * (heavy ? 0.26 : 0.12);
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: 3, height: heavy ? 70 : 52, borderRadius: 2, background: "rgba(205,225,255,0.55)", transform: `rotate(${heavy ? 15 : 7}deg)` }} />;
    })}
  </>
);
/** latar dalam ruangan: hujan/badai cukup suasana gelap + kilat, tanpa titik hujan */
const INDOOR = new Set(["ruang", "balairung"]);
const FxLayer: React.FC<{ scenes: NeoStoryProps["scenes"] }> = ({ scenes }) => {
  const t = useCurrentFrame() / FPS;
  const sc = scenes.find((s) => t >= s.a && t < s.b);
  const fx = sc?.k.fx;
  if (!sc || !fx) return null;
  const fade = clamp01(Math.min(t - sc.a, sc.b - t) / 0.25);
  if (fx === "kabut")
    return (
      <AbsoluteFill style={{ opacity: fade }}>
        <AbsoluteFill style={{ background: "rgba(222,228,238,0.1)" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(230,235,242,0) 30%, rgba(230,235,242,0.4) 78%, rgba(230,235,242,0.58))", transform: `translateX(${Math.sin(t * 0.3) * 40}px)` }} />
      </AbsoluteFill>
    );
  if (fx === "malam")
    return (
      <AbsoluteFill style={{ opacity: fade }}>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,10,40,0.72), rgba(14,22,70,0.45) 55%, rgba(10,14,40,0.55))", mixBlendMode: "multiply" }} />
        <div style={{ position: "absolute", right: 130, top: 120, width: 120, height: 120, borderRadius: "50%", background: "#fdf3c8", boxShadow: "0 0 80px 30px rgba(253,243,200,0.35)" }} />
      </AbsoluteFill>
    );
  const heavy = fx === "badai";
  const ph = (t * 0.41 + 0.3) % 1, flash = heavy && ph < 0.05 ? 1 - ph / 0.05 : 0;
  const bolt = heavy && ph < 0.035;
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <AbsoluteFill style={{ background: heavy ? "linear-gradient(180deg, rgba(20,24,40,0.78), rgba(30,36,56,0.5))" : "rgba(40,52,76,0.38)", mixBlendMode: "multiply" }} />
      {!INDOOR.has(sc.k.place) && <Rain t={t} heavy={heavy} />}
      {bolt && !INDOOR.has(sc.k.place) && (
        <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
          <polyline points={`${560 + Math.round(ph * 4000) % 300},0 520,260 610,300 470,620 560,650 430,980`} fill="none" stroke="#fffbe6" strokeWidth={14} strokeLinejoin="round" />
        </svg>
      )}
      {flash > 0 && <AbsoluteFill style={{ background: "#eef4ff", opacity: 0.7 * flash }} />}
    </AbsoluteFill>
  );
};

// ---------------- transisi antaradegan (lapisan di atas dunia 3D) ----------------
const TransLayer: React.FC<{ scenes: NeoStoryProps["scenes"] }> = ({ scenes }) => {
  const t = useCurrentFrame() / FPS;
  let best: { tr: string; d: number; text?: string } | null = null;
  for (let i = 1; i < scenes.length; i++) {
    const tr = scenes[i].k.trans ?? "potong";
    if (tr === "potong") continue;
    const d = t - scenes[i].a, w = tr === "waktu" ? 0.75 : tr === "gelap" ? 0.4 : 0.3;
    if (d > -w && d < w) { best = { tr, d: d / w, text: scenes[i].k.tag?.text }; break; }
  }
  if (!best) return null;
  const k = 1 - Math.abs(best.d);
  if (best.tr === "gelap" || best.tr === "waktu")
    return (
      <AbsoluteFill style={{ background: "#07060a", opacity: Math.min(1, k * 1.4) }}>
        {best.tr === "waktu" && <div style={{ position: "absolute", top: 900, width: "100%", textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: 54, letterSpacing: "0.2em", color: "#f5efe4", opacity: clamp01(k * 2 - 0.6) }}>· · ·</div>}
      </AbsoluteFill>
    );
  if (best.tr === "putih") return <AbsoluteFill style={{ background: "#ffffff", opacity: best.d < 0 ? k * 0.6 : k }} />;
  if (best.tr === "geser")
    return (
      <AbsoluteFill style={{ backdropFilter: `blur(${Math.round(36 * k)}px)`, WebkitBackdropFilter: `blur(${Math.round(36 * k)}px)` }}>
        <AbsoluteFill style={{ background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 40px, rgba(0,0,0,0.12) 40px 120px)", opacity: k, transform: `translateX(${best.d * 600}px)` }} />
      </AbsoluteFill>
    );
  // larut
  return <AbsoluteFill style={{ backdropFilter: `blur(${Math.round(18 * k)}px)`, WebkitBackdropFilter: `blur(${Math.round(18 * k)}px)`, background: `rgba(255,250,240,${0.35 * k})` }} />;
};

export const NeoStory: React.FC<NeoStoryProps> = (props) => {
  const story = useMemo(() => makeStory(props), [props]);
  const first = props.scenes[0];
  return (
    <AbsoluteFill>
      <ToonCanvas story={story} />
      <FxLayer scenes={props.scenes} />
      <TransLayer scenes={props.scenes} />
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {props.hook && first && (
          <>
            <Pop from={0.1} to={first.b - 0.1} y={150} center>
              <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 34, letterSpacing: "0.12em", color: "#fff", background: "#E3262B", padding: "8px 22px", borderRadius: 8 }}>{props.hook.topic}</div>
            </Pop>
            <Pop from={0.25} to={first.b - 0.1} y={230} center><Hook a={props.hook.a} b={props.hook.b} bColor="#FFD23F" /></Pop>
          </>
        )}
        {props.scenes.map((s, i) => s.k.tag && (i > 0 || !props.hook) ? (
          <Pop key={i} from={s.a + 0.08} to={s.b - 0.08} y={170} center><Tag text={s.k.tag.text} bg={TAG_COL[s.k.tag.color][0]} color={TAG_COL[s.k.tag.color][1]} size={58} /></Pop>
        ) : null)}
        {props.subtitles && <Subs cues={props.cues} />}
      </AbsoluteFill>
      {/* audio (VO + musik + efek) dicampur oleh tools/production/kartun.py; di sini hanya untuk pratinjau Studio */}
      {props.audio && <Audio src={staticFile(props.audio)} />}
    </AbsoluteFill>
  );
};
