// Shared pieces for the 9:16 "3D Dunia" Shorts series: timing helpers, camera rig, the series look for words on screen.
import React from 'react';
import {Audio, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {sans, mono} from '../VoxFrames';
import {VMark} from '../Brand';
import {BRAND} from '../channel';

export const FPS = 30, W = 1080, H = 1920;
export const s = (sec: number) => Math.round(sec * FPS);
export const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
export const ease = Easing.bezier(0.65, 0, 0.35, 1);
export const K = (t: number, a: number, b: number, e = ease) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
export const YEL = '#FFD23F', CREAM = '#F6F0E4', INK = '#12141A', RED = '#FF4A3D';
export {sans, mono};

// camera keys: [t, px, py, pz, tx, ty, tz]
export type Key = [number, number, number, number, number, number, number];
export function camAt(keys: Key[], t: number) {
  let k = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) { const u = ease(Math.min(1, Math.max(0, (t - a[0]) / Math.max(0.001, b[0] - a[0])))); k = a.map((v, j) => v + (b[j] - v) * u) as Key; break; }
  }
  return {pos: new THREE.Vector3(k[1], k[2], k[3]), target: new THREE.Vector3(k[4], k[5], k[6])};
}
export const Rig: React.FC<{c: {pos: THREE.Vector3; target: THREE.Vector3}; shake?: number; t?: number}> = ({c, shake = 0, t = 0}) => {
  const {camera} = useThree();
  const dx = shake * Math.sin(t * 57) * 0.06, dy = shake * Math.cos(t * 43) * 0.06;
  camera.position.set(c.pos.x + dx, c.pos.y + dy, c.pos.z); camera.lookAt(c.target.x + dx, c.target.y + dy, c.target.z); camera.updateProjectionMatrix();
  return null;
};

// time-map: each Short is laid out on a storyboard clock; WARP maps real video time onto it so beats land on the voice
export const WarpCtx = React.createContext<(t: number) => number>((t) => t);
export const warpOf = (pairs: [number, number][]) => (t: number) => interpolate(t, pairs.map(p => p[0]), pairs.map(p => p[1]), clamp);
export const useTau = () => { const f = useCurrentFrame(); return React.useContext(WarpCtx)(f / FPS); };
// voice, the shared series music and the SFX (SFX times are real video time)
export const ShortAudio: React.FC<{vo: string; sfx: [number, string, number][]}> = ({vo, sfx}) => (
  <>
    <Audio src={staticFile('music_short.mp3')} volume={0.26} />
    <Sequence from={s(0.8)}><Audio src={staticFile(vo)} /></Sequence>
    {sfx.map(([tt, n, v], i) => <Sequence key={i} from={s(tt)} durationInFrames={s(2.5)}><Audio src={staticFile(`sfx/${n}.wav`)} volume={v} /></Sequence>)}
  </>
);

// a world point to screen pixels, for labels pinned to 3D things
const projCam = new THREE.PerspectiveCamera(40, W / H, 0.1, 500);
export function project(p: THREE.Vector3, c: {pos: THREE.Vector3; target: THREE.Vector3}, fov: number) {
  projCam.fov = fov; projCam.position.copy(c.pos); projCam.lookAt(c.target); projCam.updateProjectionMatrix(); projCam.updateMatrixWorld();
  const v = p.clone().project(projCam);
  return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H};
}

// words on screen pop in with a spring and fade out at `to`
export const Pop: React.FC<{from: number; to: number; x?: number; y: number; center?: boolean; children: React.ReactNode}> = ({from, to, x = 70, y, center, children}) => {
  const t = useTau(), f = t * FPS;
  const k = f < s(from) ? 0 : spring({frame: f - s(from), fps: FPS, config: {damping: 13, stiffness: 160}}) * interpolate(t, [to - 0.25, to], [1, 0], clamp);
  if (k <= 0.01) return null;
  return <div style={{position: 'absolute', left: center ? 0 : x, right: center ? 0 : undefined, top: y, display: 'flex', justifyContent: center ? 'center' : 'flex-start', opacity: Math.min(1, k * 1.5), transform: `scale(${0.85 + 0.15 * k})`, transformOrigin: center ? 'center' : 'left center'}}>{children}</div>;
};
// the big two-line hook at the top
export const Hook: React.FC<{a: string; b: string; bColor?: string; dark?: boolean}> = ({a, b, bColor = YEL, dark = true}) => (
  <div style={{fontFamily: sans, fontWeight: 900, textAlign: 'center', lineHeight: 1.02, color: dark ? CREAM : INK, textShadow: dark ? '0 6px 30px rgba(0,0,0,0.6)' : '0 4px 20px rgba(255,255,255,0.5)'}}>
    <div style={{fontSize: 84}}>{a}</div><div style={{fontSize: 104, color: bColor}}>{b}</div>
  </div>
);
export const Tag: React.FC<{text: string; bg?: string; color?: string; size?: number}> = ({text, bg = YEL, color = INK, size = 44}) => (
  <div style={{background: bg, color, fontFamily: sans, fontWeight: 900, fontSize: size, padding: '12px 26px', borderRadius: 16, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>{text}</div>
);
export const Note: React.FC<{text: string; dark?: boolean}> = ({text, dark = true}) => (
  <div style={{fontFamily: mono, fontWeight: 700, fontSize: 34, color: dark ? CREAM : INK, opacity: 0.9, letterSpacing: '0.04em', textShadow: dark ? '0 3px 14px rgba(0,0,0,0.7)' : 'none'}}>{text}</div>
);
// the series bug, top-left, and the channel outro at the bottom
export const SeriesBug: React.FC<{n: number; dark?: boolean}> = ({n, dark = true}) => (
  <div style={{position: 'absolute', left: 60, top: 70, fontFamily: mono, fontWeight: 700, fontSize: 28, letterSpacing: '0.18em', color: dark ? CREAM : INK, opacity: 0.75}}>3D DUNIA · #{n}</div>
);
export const Outro: React.FC<{at: number}> = ({at}) => {
  const f = useTau() * FPS;
  if (f < s(at)) return null;
  const k = spring({frame: f - s(at), fps: FPS, config: {damping: 16}});
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 150, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * 40}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, padding: '16px 28px', background: '#1C0609', borderRadius: 18}}>
        <VMark size={64} bg="#1C0609" />
        <div style={{fontFamily: sans, color: '#F5EFE4'}}><div style={{fontWeight: 900, fontSize: 34}}>{BRAND.name}</div><div style={{fontWeight: 700, fontSize: 22, opacity: 0.75}}>{BRAND.tagline}</div></div>
      </div>
    </div>
  );
};
// a lathe from a 2D profile [[radius, y], ...]
export const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
