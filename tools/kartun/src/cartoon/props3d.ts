// Primitive 3D props in the two-tone toon look (no external models).
import * as THREE from "three";
import { mesh, ctex, rng, V3 } from "./engine";

const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const C = (r0: number, r1: number, h: number, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n);
const S = (r: number, d = 2) => new THREE.IcosahedronGeometry(r, d);

export const ground = (root: THREE.Group, color: string, speck: string, size = 1400) => {
  const tex = ctex(512, 512, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 512, 512); const r = rng(7);
    for (let i = 0; i < 900; i++) { g.fillStyle = speck; g.globalAlpha = 0.12 + 0.2 * r(); const x = r() * 512, y = r() * 512, s = 2 + 6 * r(); g.fillRect(x, y, s, s * 0.6); }
    g.globalAlpha = 1;
  }, [size / 8, size / 8]);
  const m = mesh(new THREE.PlaneGeometry(size, size), "#ffffff", [0, 0, 0], { rot: [-Math.PI / 2, 0, 0], map: tex, shadow: false });
  root.add(m); return m;
};

export const hills = (root: THREE.Group, cols: string[], r0 = 230, n = 14, seed = 3) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3, d = r0 + 80 * r(), w = 60 + 70 * r();
    root.add(mesh(S(1, 3), cols[i % cols.length], [Math.cos(a) * d, -4, Math.sin(a) * d], { scale: [w, 14 + 22 * r(), w * 0.7], shadow: false }));
  }
};

/** a eucalyptus-ish tree: pale trunk, grey-green canopy blobs */
export const gumTree = (root: THREE.Group, p: V3, s = 1, seed = 1, trunk = "#dcd2c2", leaf = "#7d9a5c") => {
  const g = new THREE.Group(), r = rng(seed);
  g.add(mesh(C(0.22, 0.38, 6.5), trunk, [0, 3.25, 0]));
  for (let i = 0; i < 3; i++) { const b = mesh(C(0.08, 0.16, 3), trunk, [0.6 * (i - 1), 6, 0], { rot: [0, 0, (i - 1) * 0.6] }); g.add(b); }
  for (let i = 0; i < 6; i++) g.add(mesh(S(1.6 + r() * 1.1), i % 2 ? leaf : "#6f8c52", [(r() - 0.5) * 4.5, 7.2 + r() * 2.4, (r() - 0.5) * 3.5], { scale: [1.2, 0.8, 1.1] }));
  g.position.set(...p); g.scale.setScalar(s); g.rotation.y = r() * 6; root.add(g); return g;
};
/** a round European tree (oak/elm) */
export const roundTree = (root: THREE.Group, p: V3, s = 1, seed = 1, leaf = "#5f9a4a") => {
  const g = new THREE.Group(), r = rng(seed);
  g.add(mesh(C(0.25, 0.4, 3.4), "#6b4a32", [0, 1.7, 0]));
  for (let i = 0; i < 5; i++) g.add(mesh(S(1.5 + r() * 0.9), i % 2 ? leaf : "#4f8a40", [(r() - 0.5) * 2.6, 4.2 + r() * 1.8, (r() - 0.5) * 2.6]));
  g.position.set(...p); g.scale.setScalar(s); root.add(g); return g;
};

export const fence = (root: THREE.Group, x0: number, x1: number, z: number, post = "#8a6a4a", wire = "#5d5b58", step = 3) => {
  for (let x = x0; x <= x1; x += step) root.add(mesh(C(0.07, 0.08, 1.25, 8), post, [x, 0.62, z]));
  for (const y of [0.55, 0.95]) root.add(mesh(B(x1 - x0, 0.025, 0.025), wire, [(x0 + x1) / 2, y, z], { shadow: false }));
};

/** a 1930s army truck facing +x, origin at the ground under the centre */
export const truck = (col = "#5b6844") => {
  const g = new THREE.Group();
  g.add(mesh(B(5.2, 0.35, 1.7), "#2f3130", [0, 0.75, 0]));
  g.add(mesh(B(1.5, 1.35, 1.8), col, [1.15, 1.6, 0]));
  g.add(mesh(B(1.3, 0.85, 1.5), col, [2.45, 1.32, 0]));
  g.add(mesh(B(0.06, 0.55, 1.5), "#a9c8d8", [1.92, 1.95, 0]));
  g.add(mesh(B(2.9, 0.12, 1.95), "#7a6244", [-1.05, 1.0, 0]));
  for (const z of [-0.95, 0.95]) g.add(mesh(B(2.9, 0.45, 0.08), col, [-1.05, 1.27, z]));
  g.add(mesh(B(0.08, 0.45, 1.95), col, [-2.5, 1.27, 0]));
  for (const x of [-1.7, 1.9]) for (const z of [-0.92, 0.92]) g.add(mesh(C(0.46, 0.46, 0.3, 18), "#262628", [x, 0.46, z], { rot: [Math.PI / 2, 0, 0] }));
  for (const z of [-0.6, 0.6]) g.add(mesh(S(0.12, 1), "#fff2c2", [3.12, 1.32, z]));
  return g;
};
/** a Lewis gun on a post; points along local -z; returns the group and the muzzle offset */
export const lewisGun = () => {
  const g = new THREE.Group(), k = "#2c2e30";
  g.add(mesh(C(0.05, 0.06, 0.75, 8), k, [0, 0.37, 0]));
  const top = new THREE.Group(); top.position.y = 0.78; g.add(top);
  top.add(mesh(C(0.11, 0.11, 0.95, 14), "#3a3d3f", [0, 0, -0.25], { rot: [Math.PI / 2, 0, 0] }));
  top.add(mesh(C(0.035, 0.035, 0.5, 8), k, [0, 0, -0.95], { rot: [Math.PI / 2, 0, 0] }));
  top.add(mesh(C(0.22, 0.22, 0.07, 22), k, [0, 0.15, 0.05]));
  top.add(mesh(B(0.09, 0.16, 0.55), "#6b4a32", [0, -0.03, 0.5]));
  return { g, top, muzzle: new THREE.Vector3(0, 0.78, -1.22) };
};

export const windmill = (root: THREE.Group, p: V3) => {
  const g = new THREE.Group(), k = "#8b8f94";
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = mesh(B(0.1, 9.2, 0.1), k, [sx * 0.8, 4.5, sz * 0.8], { rot: [sz * -0.09, 0, sx * 0.09] }); g.add(leg); }
  for (const y of [2, 4.5, 7]) g.add(mesh(B(1.6 - y * 0.14, 0.06, 1.6 - y * 0.14), k, [0, y, 0]));
  const rotor = new THREE.Group(); rotor.position.set(0, 9.3, 0.4); g.add(rotor);
  for (let i = 0; i < 16; i++) { const b = mesh(B(0.32, 1.7, 0.03), "#c9ccd0", [0, 0, 0]); b.geometry.translate(0, 1.05, 0); b.rotation.z = (i / 16) * Math.PI * 2; b.rotation.y = 0.35; rotor.add(b); }
  rotor.add(mesh(C(0.2, 0.2, 0.3, 12), "#5a5d60", [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }));
  g.add(mesh(B(0.05, 0.9, 1.6), "#b9433a", [0, 9.3, -1.3]));
  g.position.set(...p); root.add(g); return rotor;
};

export const house = (root: THREE.Group, p: V3, wall = "#e8dcc4", roof = "#9aa0a6", w = 8, d = 6, h = 3, ry = 0) => {
  const g = new THREE.Group();
  g.add(mesh(B(w, h, d), wall, [0, h / 2, 0]));
  const rf = new THREE.Shape(); rf.moveTo(-d / 2 - 0.4, 0); rf.lineTo(0, 1.8); rf.lineTo(d / 2 + 0.4, 0); rf.lineTo(-d / 2 - 0.4, 0);
  const rg = new THREE.ExtrudeGeometry(rf, { depth: w + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.6) / 2);
  g.add(mesh(rg, roof, [0, h, 0], { rot: [0, Math.PI / 2, 0] }));
  g.add(mesh(B(1.1, 2, 0.08), "#7b4b33", [0, 1, d / 2 + 0.02]));
  for (const x of [-w / 3, w / 3]) g.add(mesh(B(1.2, 1, 0.08), "#9bc0d4", [x, 1.7, d / 2 + 0.02]));
  g.add(mesh(B(w, 0.12, 2), roof, [0, h - 0.4, d / 2 + 1], { rot: [0.2, 0, 0] }));
  g.position.set(...p); g.rotation.y = ry; root.add(g); return g;
};
