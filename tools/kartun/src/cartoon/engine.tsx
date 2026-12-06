
// (lib/: two-tone world shading, lit character cards, ink pass, thin-lens blur, bloom, neutral tone map, colour grade).
// A story supplies: a static world (build), per-frame posing (update) and a shot table (camera, light, lens).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback, NOINK } from "./lib/ink";
import { LensBlur } from "./lib/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./lib/grade";
import { LIGHTS, LOOK } from "./lib/lights";
import { TONE, CHAR, twoTone, untone } from "./lib/shade";
import { cardShade, CARD_K } from "./lib/cardshade";
import { Pen } from "./lib/toon";

export const FPS = 30;
export type Light = "day" | "golden";
export type V3 = [number, number, number];
export type Shot = { pos: V3; look: V3; fov: number; roll?: number; light: Light; cInf: number; focus?: V3; sunAz?: number; sunEl?: number };
export interface Story {
  frames: number;
  build(root: THREE.Group): void;
  update(t: number, cam: THREE.PerspectiveCamera): void;
  shot(t: number): Shot;
  bg?: string;
}

// ---------------- helpers for stories ----------------
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const k = clamp01(x); return k * k * k * (k * (k * 6 - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
/** two-tone lit world material */
const matCache = new Map<string, THREE.MeshLambertMaterial>();
export const mat = (color: string, map?: THREE.Texture) => {
  const k = color + (map ? map.uuid : "");
  if (!matCache.has(k)) matCache.set(k, twoTone(new THREE.MeshLambertMaterial({ color, map: map ?? null })));
  return matCache.get(k)!;
};
export const mesh = (geo: THREE.BufferGeometry, color: string, p: V3 = [0, 0, 0], opts: { rot?: V3; scale?: V3; map?: THREE.Texture; shadow?: boolean } = {}) => {
  const m = new THREE.Mesh(geo, mat(color, opts.map));
  m.position.set(...p); if (opts.rot) m.rotation.set(...opts.rot); if (opts.scale) m.scale.set(...opts.scale);
  m.castShadow = opts.shadow ?? true; m.receiveShadow = true;
  return m;
};
/** a canvas texture painted once */
export const ctex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; paint(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};

// ---------------- character cards ----------------
// 600x1000 design canvas (toon.ts), soles at y = 975. A card is a camera-facing (yaw) plane on the NOINK layer.
const blobTex = (() => { let t: THREE.Texture | null = null; return () => t ??= ctex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(0.6, "rgba(0,0,0,0.25)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }); })();
const cardGeo = new Map<number, THREE.PlaneGeometry>();
const geoFor = (h: number) => {
  if (!cardGeo.has(h)) { const g = new THREE.PlaneGeometry(h * 0.6, h); g.translate(0, h / 2 - h * 0.025, 0); cardGeo.set(h, g); }
  return cardGeo.get(h)!;
};
export const cardMaterial = (tex: THREE.Texture) => cardShade(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
/** one pose painted into its own canvas (shared by any number of sprites) */
export class Frame {
  canvas = document.createElement("canvas"); tex: THREE.CanvasTexture; mat: THREE.MeshLambertMaterial;
  constructor(draw: (p: Pen) => void, res = 1) {
    this.canvas.width = 600 * res; this.canvas.height = 1000 * res;
    const g = this.canvas.getContext("2d")!; g.scale(res, res);
    draw(new Pen(g));
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = cardMaterial(this.tex);
  }
}
/** a set of poses cached by key */
export class Poses { private m = new Map<string, Frame>(); get(key: string, draw: (p: Pen) => void, res = 1) { if (!this.m.has(key)) this.m.set(key, new Frame(draw, res)); return this.m.get(key)!; } }
export class Sprite {
  group = new THREE.Group(); card: THREE.Mesh; blob: THREE.Mesh; h: number;
  constructor(h: number, blobW = 0.6) {
    this.h = h;
    this.card = new THREE.Mesh(geoFor(h)); this.card.layers.set(NOINK); this.card.renderOrder = 2;
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, toneMapped: false, color: "#3a2a3a" }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.02; this.blob.scale.set(h * blobW, h * blobW * 0.35, 1); this.blob.layers.set(NOINK); this.blob.renderOrder = 1;
    this.group.add(this.blob, this.card);
  }
  set(frame: Frame, x: number, z: number, y = 0, flip = false) { this.card.material = frame.mat; this.group.position.set(x, y, z); this.card.scale.x = flip ? -1 : 1; this.group.visible = true; return this; }
  hide() { this.group.visible = false; return this; }
  face(cam: THREE.Camera) { const p = this.group.position; this.card.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); }
}
/** an effect card (no lighting, no ink): bursts, puffs, muzzle flash */
export class FxCard {
  mesh: THREE.Mesh; private poses = new Map<string, THREE.Texture>();
  constructor(h: number, glow = 1) {
    this.mesh = new THREE.Mesh(geoFor(h), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: true, color: new THREE.Color(glow, glow, glow) }));
    this.mesh.layers.set(NOINK); this.mesh.renderOrder = 3;
  }
  show(key: string, draw: (p: Pen) => void, x: number, y: number, z: number, cam: THREE.Camera, s = 1) {
    if (!this.poses.has(key)) this.poses.set(key, new Frame(draw).tex);
    const m = this.mesh.material as THREE.MeshBasicMaterial; m.map = this.poses.get(key)!; m.needsUpdate = true;
    this.mesh.position.set(x, y, z); this.mesh.scale.setScalar(s); this.mesh.visible = true;
    this.mesh.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z);
  }
  hide() { this.mesh.visible = false; }
}

// ---------------- sky ----------------
const skyMaterial = (light: Light) => {
  const s = LOOK[light].sky, cols = s.c.map((c) => untone(c));
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
    uniforms: { c: { value: cols.map((c) => new THREE.Vector3(c.r, c.g, c.b)) }, e: { value: s.e } },
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 c[5]; uniform float e[5]; varying vec3 vD;
      void main(){ float el = degrees(asin(clamp(vD.y,-1.0,1.0))); vec3 col = c[0];
        for (int i = 0; i < 4; i++) { float k = smoothstep(e[i], e[i+1], el); col = mix(col, c[i+1], k); }
        gl_FragColor = vec4(col, 1.0); #include <tonemapping_fragment>
        #include <colorspace_fragment> }`,
  });
};

// ---------------- the canvas ----------------
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), sunDir = new THREE.Vector3();

const Inner: React.FC<{ story: Story }> = ({ story }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene, gl, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(() => {
    const root = new THREE.Group();
    story.build(root);
    const sun = new THREE.DirectionalLight("#ffffff", 2.8); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 200;
    const hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 0.55);
    root.add(sun, sun.target, hemi);
    const skies = { day: new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMaterial("day")), golden: new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMaterial("golden")) };
    Object.values(skies).forEach((s) => { s.layers.set(NOINK); s.renderOrder = -1; root.add(s); });
    return { root, sun, hemi, skies };
  }, [story]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam), lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [cam, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  useEffect(() => { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; }, [gl]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx]);

  // camera
  const s = story.shot(t), L = LIGHTS[s.light], W = LOOK[s.light];
  cam.position.set(...s.pos); cam.up.set(0, 1, 0); cam.lookAt(...s.look);
  if (s.roll) cam.rotateZ((s.roll * Math.PI) / 180);
  cam.fov = s.fov; cam.near = 0.15; cam.far = 1500; cam.updateProjectionMatrix();
  world.skies.day.visible = s.light === "day"; world.skies.golden.visible = s.light === "golden";
  world.skies.day.position.copy(cam.position); world.skies.golden.position.copy(cam.position);
  // sun: camera-relative azimuth/elevation (0 = straight ahead = backlight, +90 = screen right)
  cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(fwd, up).normalize();
  const az = ((s.sunAz ?? L.az) * Math.PI) / 180, el = ((s.sunEl ?? L.el) * Math.PI) / 180;
  sunDir.copy(fwd).multiplyScalar(Math.cos(az)).addScaledVector(right, Math.sin(az)).normalize().multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el));
  const tgt = new THREE.Vector3(...s.look);
  world.sun.position.copy(tgt).addScaledVector(sunDir, 80); world.sun.target.position.copy(tgt); world.sun.target.updateMatrixWorld();
  world.sun.color.set(L.sunCol); world.sun.intensity = L.sunI; world.sun.shadow.bias = L.bias; world.sun.shadow.normalBias = L.normalBias;
  world.hemi.color.set(L.sky); world.hemi.groundColor.set(L.ground); world.hemi.intensity = L.hemiI;
  // two-tone + card uniforms
  TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
  TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uSat.value = W.sat; TONE.uBounce.value.set(...W.bounce);
  CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
  CARD_K.uPx.value = size.height / 1920;
  scene.fog = new THREE.Fog(untone(L.fog), L.fogNear, L.fogFar);
  // story posing, then the lens and grade
  story.update(t, cam);
  noInkFallback(world.root);
  fpt.set(...(s.focus ?? s.look)); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd)); fx.lens.cInf = s.cInf;
  gradeFor(fx.grade, s.light);
  return (<><primitive object={world.root} dispose={null} />{post}</>);
};

export const ToonCanvas: React.FC<{ story: Story }> = ({ story }) => (
  <AbsoluteFill style={{ background: story.bg ?? "#cfe3f2" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.15, far: 1500 }}>
      <Inner story={story} />
    </ThreeCanvas>
  </AbsoluteFill>
);

// ---------------- shot tables ----------------
/** a shot: [start s, end s, camera at start, camera at end, light, lens blur, optional focus point] glides with smootherstep */
export type ShotKey = { a: number; b: number; from: { pos: V3; look: V3; fov: number; roll?: number }; to?: { pos: V3; look: V3; fov: number; roll?: number }; light?: Light; cInf?: number; focus?: V3; ease?: (k: number) => number; sunAz?: number; sunEl?: number };
export const shotAt = (keys: ShotKey[], t: number, kicks: [number, number][] = []): Shot => {
  const k = keys.find((s) => t >= s.a && t < s.b) ?? keys[keys.length - 1];
  const u = (k.ease ?? ((x: number) => x))(clamp01((t - k.a) / (k.b - k.a)));
  const to = k.to ?? k.from;
  const pos = lerp3(k.from.pos, to.pos, u), look = lerp3(k.from.look, to.look, u);
  // impact kick: flips sign every frame, decays over 7 frames
  for (const [at, amp] of kicks) { const df = Math.round((t - at) * FPS); if (df >= 0 && df < 7) { const d = amp * (1 - df / 7) * (df % 2 ? -1 : 1); pos[1] += d; look[1] += d; } }
  return { pos, look, fov: lerp(k.from.fov, to.fov, u), roll: lerp(k.from.roll ?? 0, to.roll ?? 0, u), light: k.light ?? "day", cInf: k.cInf ?? 0, focus: k.focus, sunAz: k.sunAz, sunEl: k.sunEl };
};
