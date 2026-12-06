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
import { penguin } from "./props";
import type { Act, CamId, K3dScene, Mood, NeoStoryProps, Role, TagColor } from "./types";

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
};
const MOOD: Record<Mood, Face> = { netral: "neutral", senang: "smile", tertawa: "laugh", kaget: "shock", serius: "stern", cemas: "nervous", sedih: "sad", bingung: "dazed" };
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

const makeStory = (p: NeoStoryProps): Story => {
  const P = new Poses();
  const used = p.scenes.map((s) => s.k.place);
  let places: Map<string, Place>;
  const sprites: Sprite[] = [];
  const pengs: THREE.Group[] = [];
  let snow: ReturnType<typeof snowField>;
  const maxCast = Math.max(1, ...p.scenes.map((s) => s.k.cast.length));
  const fig = (L: Look, key: string, face: Face, pose: Pose, blink: number, x = 0, res = 1, talk = 0) => {
    const q = pose === "walk" ? quant(x % 1, 8) : pose === "wave" ? quant(x, 4) : 0;
    return P.get(`n${key}_${face}_${pose}_${blink}_${q}_${res}_${talk}`, (pen) => drawTokoh(pen.g, L, { face, pose, blink: !!blink, phase: q, wave: q, talk }), res);
  };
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
      for (let i = 0; i < maxCast; i++) { const s = new Sprite(HUMAN_H); sprites.push(s); root.add(s.group); }
      for (let i = 0; i < maxCast; i++) { const g = penguin(root, [0, 0, 0], 0, 0.55); g.visible = false; pengs.push(g); }
      snow = snowField(); root.add(snow.m);
    },
    update(t, cam) {
      sprites.forEach((s) => s.hide()); pengs.forEach((g) => (g.visible = false));
      const sc = scAt(t), k = sc.k, pl = places.get(k.place)!, S = pl.stage, u = t - sc.a, dur = sc.b - sc.a;
      places.forEach((q) => q.tick?.(t));
      snow.m.visible = !!k.snow; if (k.snow) snow.update(t, S);
      const n = k.cast.length;
      k.cast.forEach((c, i) => {
        const x0 = S[0] + (n > 1 ? (i - (n - 1) / 2) * 1.1 : 0), z0 = S[2] - (i % 2) * 0.5;
        const expr: Face = c.act === "kaget" ? "shock" : MOOD[c.mood] ?? "neutral";
        if (c.who === "penguin") {
          const g = pengs[i]; g.visible = true;
          const wx = c.act === "jalan" ? -2.5 + 5 * clamp01(u / dur) : 0;
          g.position.set(x0 + wx, Math.abs(Math.sin(t * 8 + i)) * (c.act === "jalan" || c.act === "lambai" ? 0.08 : 0.02), z0);
          g.rotation.y = c.act === "jalan" ? Math.PI / 2 : Math.sin(t * 1.3 + i) * 0.25; g.rotation.z = c.act === "jalan" ? Math.sin(t * 8 + i) * 0.12 : 0;
          return;
        }
        const o = ROLE[c.who](i), key = c.who + i, s = sprites[i], close = k.cam === "dekat" && i === 0 ? 2 : 1, bl = blinkAt(t, i * 3 + 1), tk = i === 0 ? talkAt(t) : 0;
        if (c.act === "jalan") {
          const x = x0 - 2 + 4 * clamp01(u / dur);
          s.set(fig(o, key, expr as Face, "walk", bl, u * 1.8 + i * 0.37, close, tk), x, z0).face(cam);
        } else {
          const pose: Pose = c.act === "lambai" ? "wave" : c.act === "kaget" ? "shock" : c.act === "duduk" ? "sit" : "stand";
          const hop = c.act === "kaget" ? 0.12 * Math.max(0, Math.sin(Math.min(1, u / 0.3) * Math.PI)) : 0;
          s.set(fig(o, key, expr as Face, pose, bl, 0.5 + 0.5 * Math.sin(t * 9 + i), close, tk), x0, z0, hop).face(cam);
        }
      });
    },
    shot(t): Shot {
      const sc = scAt(t), k = sc.k, pl = places.get(k.place)!, idx = p.scenes.indexOf(sc);
      const n = k.cast.length, lead = leadX(n);
      const c = camFor(k.cam, pl, k.cast[0]?.who === "penguin" ? lead : lead, n, idx);
      const ease = k.cam === "naik" || k.cam === "orbit" || k.cam === "geser" ? smooth : (x: number) => x;
      const uu = ease(clamp01((t - sc.a) / Math.max(0.5, sc.b - sc.a)));
      return { pos: lerp3(c.from.pos, c.to.pos, uu), look: lerp3(c.from.look, c.to.look, uu), fov: lerp(c.from.fov, c.to.fov, uu), roll: k.cast.some((m) => m.act === "kaget") && k.cam === "dekat" ? 3 : 0, light: k.light, cInf: c.cInf, focus: c.focus };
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

export const NeoStory: React.FC<NeoStoryProps> = (props) => {
  const story = useMemo(() => makeStory(props), [props]);
  const first = props.scenes[0];
  return (
    <AbsoluteFill>
      <ToonCanvas story={story} />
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
