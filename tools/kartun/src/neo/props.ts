// NEO AI STUDIO · properti 3D orisinal (primitif three.js, gaya dua-nada + tinta dari engine kartun).
import * as THREE from "three";
import { mesh, ctex, rng, V3 } from "../cartoon/engine";
import { roundTree, house } from "../cartoon/props3d";

const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const C = (r0: number, r1: number, h: number, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
const S = (r: number, d = 2) => new THREE.IcosahedronGeometry(r, d);
const at = (g: THREE.Object3D, p: V3, ry = 0, s = 1) => { g.position.set(...p); g.rotation.y = ry; g.scale.setScalar(s); return g; };

/** piringan tanah berwarna untuk satu lokasi */
export const patch = (root: THREE.Group, p: V3, r: number, color: string, speck: string, seed = 3) => {
  const tex = ctex(512, 512, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 512, 512); const q = rng(seed);
    for (let i = 0; i < 700; i++) { g.fillStyle = speck; g.globalAlpha = 0.1 + 0.18 * q(); const x = q() * 512, y = q() * 512, s = 2 + 7 * q(); g.fillRect(x, y, s, s * 0.6); }
    g.globalAlpha = 1;
  }, [r / 6, r / 6]);
  const m = mesh(new THREE.CircleGeometry(r, 64), "#ffffff", [p[0], 0.005 + seed * 0.0005, p[2]], { rot: [-Math.PI / 2, 0, 0], map: tex, shadow: false });
  root.add(m); return m;
};
/** cincin bukit di sekitar satu lokasi */
export const ring = (root: THREE.Group, c: V3, cols: string[], r0 = 120, n = 12, seed = 3, hMin = 14, hVar = 22) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 0.95 + (i / (n - 1)) * Math.PI * 1.1 + r() * 0.2, d = r0 + 50 * r(), w = 50 + 60 * r();
    root.add(mesh(S(1, 3), cols[i % cols.length], [c[0] + Math.cos(a) * d, -4, c[2] + Math.sin(a) * d], { scale: [w, hMin + hVar * r(), w * 0.7], shadow: false }));
  }
};

// ---------------- Antartika ----------------
export const hut = (root: THREE.Group, p: V3, ry = 0, wall = "#7a8a5a", roof = "#5f7044", w = 7, d = 5, h = 3) => {
  const g = new THREE.Group();
  g.add(mesh(B(w, h, d), wall, [0, h / 2, 0]));
  // atap pelana
  const r1 = mesh(B(w + 0.5, 0.25, d * 0.62), roof, [0, h + 0.75, d * 0.24], { rot: [0.55, 0, 0] });
  const r2 = mesh(B(w + 0.5, 0.25, d * 0.62), roof, [0, h + 0.75, -d * 0.24], { rot: [-0.55, 0, 0] });
  g.add(r1, r2);
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 1.5)]);
  for (const s of [-1, 1]) g.add(mesh(new THREE.ShapeGeometry(tri), wall, [s * w / 2 * 1.001, h, 0], { rot: [0, s * Math.PI / 2, 0] }));
  g.add(mesh(B(1.1, 2, 0.1), "#3b2b1f", [w * 0.22, 1, d / 2 + 0.05]));
  for (const x of [-w * 0.25, w * 0.02]) g.add(mesh(B(0.9, 0.8, 0.08), "#ffd98a", [x, 1.9, d / 2 + 0.05]));
  // salju di atap
  g.add(mesh(B(w + 0.6, 0.18, d * 0.3), "#f4f8fc", [0, h + 1.35, 0]));
  root.add(at(g, p, ry)); return g;
};
export const tent = (root: THREE.Group, p: V3, col = "#c24a2e", s = 1, ry = 0) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.ConeGeometry(2.6, 3.4, 4), col, [0, 1.7, 0], { rot: [0, Math.PI / 4, 0] }));
  g.add(mesh(B(1.1, 1.4, 0.05), "#2b2224", [0, 0.7, 1.32]));
  root.add(at(g, p, ry, s)); return g;
};
export const flagpole = (root: THREE.Group, p: V3, cols = ["#d23b35", "#ffffff"], h = 9) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.07, 0.1, h), "#9aa3ad", [0, h / 2, 0]));
  g.add(mesh(S(0.16), "#e8c45a", [0, h + 0.1, 0]));
  const tex = ctex(128, 80, (c) => { const n = 6; for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(0, (i * 80) / n, 128, 80 / n + 1); } });
  const flag = mesh(B(2.2, 1.35, 0.04), "#ffffff", [1.12, h - 0.75, 0], { map: tex });
  g.add(flag);
  root.add(at(g, p)); return { g, flag };
};
export const lamp = (root: THREE.Group, p: V3, h = 3.2) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.06, 0.08, h), "#4a4f5a", [0, h / 2, 0]));
  const bulb = new THREE.Mesh(S(0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.6) }));
  bulb.position.set(0, h + 0.1, 0); g.add(bulb);
  root.add(at(g, p)); return g;
};
export const crate = (root: THREE.Group, p: V3, s = 1, col = "#a0784a") => { const m = mesh(B(1, 1, 1), col, [p[0], p[1] + s / 2, p[2]], { scale: [s, s, s] }); m.rotation.y = p[0] * 0.7; root.add(m); return m; };
export const snowcat = (root: THREE.Group, p: V3, ry = 0, col = "#d9752e") => {
  const g = new THREE.Group();
  for (const z of [-0.95, 0.95]) g.add(mesh(B(3.6, 0.8, 0.7), "#2f3238", [0, 0.4, z]));
  g.add(mesh(B(3.4, 1.1, 1.8), col, [0, 1.25, 0]));
  g.add(mesh(B(1.6, 1.0, 1.7), col, [-0.6, 2.3, 0]));
  g.add(mesh(B(0.05, 0.6, 1.4), "#a9d2ef", [0.21, 2.35, 0]));
  root.add(at(g, p, ry)); return g;
};
/** kapal penjelajah (lambung, anjungan, cerobong, tiang) */
export const ship = (root: THREE.Group, p: V3, ry = 0, hull = "#6c7480", s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(B(22, 3, 5), hull, [0, 1.2, 0]));
  g.add(mesh(new THREE.ConeGeometry(2.55, 6, 4), hull, [13.5, 1.2, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.7] }));
  g.add(mesh(B(22, 0.25, 5.1), "#3a3f48", [0, 0.1, 0]));
  g.add(mesh(B(20, 0.2, 4.6), "#b9a27a", [0, 2.8, 0]));
  g.add(mesh(B(5, 2.6, 3.6), "#e8eaee", [-3, 4.2, 0]));
  g.add(mesh(B(3.6, 1.4, 3.2), "#e8eaee", [-3, 6.2, 0]));
  for (let i = 0; i < 4; i++) g.add(mesh(B(0.5, 0.4, 0.05), "#2b3442", [-4.4 + i * 0.95, 6.3, 1.62]));
  g.add(mesh(C(0.7, 0.8, 2.6), "#c94a3a", [1.2, 4.8, 0]));
  g.add(mesh(C(0.72, 0.72, 0.5), "#22252b", [1.2, 6.2, 0]));
  g.add(mesh(C(0.09, 0.12, 9), "#5a5f68", [6, 7, 0]));
  g.add(mesh(B(0.08, 0.08, 4), "#5a5f68", [6, 9.5, 0]));
  g.add(mesh(B(4, 0.6, 0.3), "#b54a3a", [-8, 3.4, 2.5]));
  for (let i = 0; i < 9; i++) g.add(mesh(C(0.22, 0.22, 0.08, 12), "#2b3442", [-9 + i * 2.2, 1.7, 2.52], { rot: [Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 11; i++) g.add(mesh(B(0.06, 0.6, 0.06), "#e8eaee", [-10 + i * 2, 3.2, 2.45]));
  g.add(mesh(B(21, 0.06, 0.06), "#e8eaee", [0, 3.5, 2.45]));
  g.add(mesh(B(1.0, 0.1, 4.2), "#b23a3a", [0, 0.12, 0])); // garis air
  for (const x of [-5.5, -0.5]) g.add(mesh(C(0.35, 0.35, 2.2, 12), "#f08a2c", [x, 3.6, 2.2], { rot: [0, 0, Math.PI / 2] }));
  root.add(at(g, p, ry, s)); return g;
};
/** pesawat baling-baling bermain ski */
export const plane = (root: THREE.Group, p: V3, ry = 0, col = "#e07a2e", s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.6, 0.35, 7, 14), "#dfe3e8", [0, 1.6, 0], { rot: [0, 0, Math.PI / 2] }));
  g.add(mesh(B(1.6, 0.15, 10), col, [0.6, 2.05, 0]));
  g.add(mesh(B(0.9, 0.12, 3.4), col, [-3.2, 1.75, 0]));
  g.add(mesh(B(0.9, 1.4, 0.1), col, [-3.3, 2.4, 0]));
  g.add(mesh(C(0.45, 0.5, 0.5, 12), "#3a3f48", [3.6, 1.6, 0], { rot: [0, 0, Math.PI / 2] }));
  const prop = new THREE.Group(); prop.position.set(3.9, 1.6, 0);
  prop.add(mesh(B(0.08, 2.6, 0.22), "#2b2224"), mesh(B(0.08, 0.22, 2.6), "#2b2224"));
  g.add(prop);
  for (const z of [-1.2, 1.2]) { g.add(mesh(B(3.2, 0.12, 0.35), "#3a3f48", [0.4, 0.15, z])); g.add(mesh(B(0.12, 1.2, 0.12), "#3a3f48", [0.6, 0.8, z])); }
  g.add(mesh(new THREE.CircleGeometry(0.45, 20), "#ffffff", [-1.6, 1.62, 0.56])); // lencana generik
  root.add(at(g, p, ry, s)); return { g, prop };
};
/** dinding es raksasa bertekstur retak */
export const iceWall = (root: THREE.Group, c: V3, w = 90, h = 40, seed = 2) => {
  const tex = ctex(256, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#9ec3e6"); gr.addColorStop(1, "#5f86c4"); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
    const q = rng(seed); g.strokeStyle = "rgba(30,45,90,0.55)"; g.lineWidth = 3;
    for (let i = 0; i < 26; i++) { let x = q() * 256, y = 0; g.beginPath(); g.moveTo(x, y); while (y < 512) { y += 20 + 40 * q(); x += (q() - 0.5) * 18; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 0, 256, 22);
  }, [3, 1]);
  const q = rng(seed);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const ww = w / n + 2, hh = h * (0.8 + 0.4 * q()), x = c[0] - w / 2 + (i + 0.5) * (w / n), z = c[2] - q() * 6;
    root.add(mesh(B(ww, hh, 14), "#ffffff", [x, hh / 2, z], { map: tex }));
    root.add(mesh(B(ww + 0.6, 1.4, 15), "#e9f1fa", [x, hh + 0.4, z]));
  }
};
export const sea = (root: THREE.Group, c: V3, w = 300, d = 200) => {
  const tex = ctex(256, 256, (g) => { g.fillStyle = "#2a86c2"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(180,230,250,0.55)"; g.lineWidth = 3; for (let i = 0; i < 18; i++) { const y = (i * 37) % 256, x = (i * 71) % 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40, y); g.stroke(); } }, [w / 20, d / 20]);
  const m = mesh(new THREE.PlaneGeometry(w, d), "#ffffff", [c[0], 0.03, c[2] - d / 2], { rot: [-Math.PI / 2, 0, 0], map: tex, shadow: false });
  root.add(m); return m;
};
export const iceChunk = (root: THREE.Group, p: V3, s = 1, seed = 1) => { const q = rng(seed); root.add(mesh(S(1, 0), "#e3eef8", [p[0], 0.3 * s, p[2]], { scale: [2 * s * (0.8 + 0.5 * q()), 1.4 * s, 1.6 * s], rot: [0, q() * 6, 0] })); };
/** penguin 3D sederhana */
export const penguin = (root: THREE.Group, p: V3, ry = 0, s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(S(0.5, 3), "#22252e", [0, 0.62, 0], { scale: [0.75, 1.25, 0.7] }));
  g.add(mesh(S(0.42, 3), "#f6f4ee", [0, 0.58, 0.16], { scale: [0.6, 1.05, 0.55] }));
  g.add(mesh(S(0.28, 3), "#22252e", [0, 1.32, 0.02]));
  g.add(mesh(new THREE.ConeGeometry(0.08, 0.26, 8), "#f0a23a", [0, 1.3, 0.32], { rot: [Math.PI / 2, 0, 0] }));
  for (const x of [-0.1, 0.1]) g.add(mesh(S(0.045, 1), "#ffffff", [x, 1.4, 0.24]));
  for (const x of [-0.14, 0.14]) g.add(mesh(B(0.16, 0.05, 0.22), "#f0a23a", [x, 0.03, 0.1]));
  root.add(at(g, p, ry, s)); return g;
};

// ---------------- Desa ----------------
export const village = { house, roundTree };
export const rice = (root: THREE.Group, c: V3, w = 60, d = 40) => {
  const tex = ctex(256, 64, (g) => { g.fillStyle = "#7fc25a"; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 80; i++) { g.strokeStyle = i % 3 ? "#5fa046" : "#a6db78"; g.lineWidth = 2; const x = (i * 23) % 256; g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 2, 0); g.stroke(); } }, [w / 4, 1]);
  for (let z = c[2] - d; z <= c[2] - 4; z += 2.2) root.add(mesh(B(w, 0.5, 1.6), "#ffffff", [c[0], 0.25, z], { map: tex }));
  for (let z = c[2] - d; z <= c[2] - 4; z += 2.2) root.add(mesh(B(w, 0.04, 0.6), "#6aa3c9", [c[0], 0.03, z + 1.1], { shadow: false }));
};
export const stall = (root: THREE.Group, p: V3, col = "#d9453a", ry = 0) => {
  const g = new THREE.Group();
  g.add(mesh(B(3, 0.9, 1.4), "#a0784a", [0, 0.45, 0]));
  for (const x of [-1.4, 1.4]) for (const z of [-0.6, 0.6]) g.add(mesh(C(0.05, 0.05, 2.6), "#6b4a32", [x, 1.3, z]));
  const tex = ctex(128, 32, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#ffffff" : col; c.fillRect(i * 16, 0, 16, 32); } });
  g.add(mesh(B(3.4, 0.12, 1.9), "#ffffff", [0, 2.6, 0.1], { rot: [0.18, 0, 0], map: tex }));
  const q = rng(Math.round(p[0] * 7 + p[2]));
  for (let i = 0; i < 6; i++) g.add(mesh(S(0.18, 1), ["#e0b93a", "#d9453a", "#7fbf4a", "#e07a2e"][i % 4], [-1.1 + i * 0.44, 1.0, (q() - 0.5) * 0.6]));
  root.add(at(g, p, ry)); return g;
};
export const palm = (root: THREE.Group, p: V3, s = 1) => {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) g.add(mesh(C(0.2, 0.24, 1.3, 8), "#9a7a52", [0.08 * i, 0.65 + i * 1.25, 0], { rot: [0, 0, -0.06] }));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(B(3.2, 0.1, 0.7), "#4f9a42", [Math.cos(a) * 1.5 + 0.5, 7.6, Math.sin(a) * 1.5], { rot: [0, -a, -0.45] })); }
  root.add(at(g, p, 0, s)); return g;
};

// ---------------- Kota ----------------
const shopTex = (() => ctex(128, 48, (g) => { g.fillStyle = "#3a3f48"; g.fillRect(0, 0, 128, 48); g.fillStyle = "#a9d2ef"; g.fillRect(8, 14, 50, 30); g.fillRect(70, 14, 50, 30); g.fillStyle = "#e2453c"; g.fillRect(0, 0, 128, 10); }))();
export const building = (root: THREE.Group, p: V3, w = 8, d = 8, h = 20, col = "#c9b49a", seed = 1) => {
  const q = rng(seed);
  const tex = ctex(128, 256, (g) => { g.fillStyle = col; g.fillRect(0, 0, 128, 256); for (let y = 10; y < 250; y += 22) for (let x = 10; x < 120; x += 26) { g.fillStyle = q() > 0.75 ? "#ffe39a" : "#3d5a7a"; g.fillRect(x, y, 16, 13); } }, [Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 12))]);
  root.add(mesh(B(w, h, d), "#ffffff", [p[0], h / 2, p[2]], { map: tex }));
  root.add(mesh(B(w + 0.4, 0.4, d + 0.4), "#5a5f68", [p[0], h + 0.2, p[2]]));
  for (let y = 3.2; y < h - 1; y += 6) root.add(mesh(B(w + 0.25, 0.22, d + 0.25), "#e8e2d6", [p[0], y, p[2]]));
  root.add(mesh(B(w + 0.1, 3, d + 0.1), "#3a3f48", [p[0], 1.5, p[2]], { map: shopTex }));
  if (q() > 0.4) { root.add(mesh(B(w * 0.3, 1.2, d * 0.3), "#9aa0a6", [p[0] - w * 0.15, h + 1, p[2]])); root.add(mesh(C(0.5, 0.5, 1.4, 12), "#b8bec6", [p[0] + w * 0.2, h + 1.1, p[2] + d * 0.1])); }
};
export const road = (root: THREE.Group, c: V3, len = 300, w = 9, rx = 0) => {
  const tex = ctex(256, 256, (g) => { g.fillStyle = "#4a4d55"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#f2efe6"; for (let y = 0; y < 256; y += 64) g.fillRect(122, y, 12, 34); }, [1, len / 12]);
  root.add(mesh(new THREE.PlaneGeometry(w, len), "#ffffff", [c[0], 0.02, c[2]], { rot: [-Math.PI / 2, 0, rx], map: tex, shadow: false }));
};
export const car = (root: THREE.Group, p: V3, col = "#3f6fb5", ry = 0) => {
  const g = new THREE.Group();
  g.add(mesh(B(3.8, 0.9, 1.7), col, [0, 0.75, 0]));
  g.add(mesh(B(2, 0.75, 1.55), col, [-0.2, 1.55, 0]));
  g.add(mesh(B(2.02, 0.5, 1.4), "#a9d2ef", [-0.2, 1.6, 0]));
  for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) g.add(mesh(C(0.38, 0.38, 0.3, 14), "#22252b", [x, 0.38, z], { rot: [Math.PI / 2, 0, 0] }));
  root.add(at(g, p, ry)); return g;
};
export const bench = (root: THREE.Group, p: V3, ry = 0) => {
  const g = new THREE.Group();
  g.add(mesh(B(2.2, 0.12, 0.6), "#a0784a", [0, 0.55, 0]), mesh(B(2.2, 0.5, 0.1), "#a0784a", [0, 0.9, -0.28]));
  for (const x of [-0.9, 0.9]) g.add(mesh(B(0.1, 0.55, 0.5), "#3a3f48", [x, 0.27, 0]));
  root.add(at(g, p, ry)); return g;
};

// ---------------- bangunan detail (jendela berbingkai, pintu, atap bertepi, cerobong) ----------------
/** rumah/pondok rapi: dinding, list atap, jendela berbingkai + kaca, pintu berkusen + anak tangga, cerobong */
export const home = (root: THREE.Group, p: V3, wall = "#efe2c6", roof = "#b5533c", w = 8, d = 6, h = 3.2, ry = 0, opt: { snow?: boolean; chimney?: boolean; lit?: boolean } = {}) => {
  const g = new THREE.Group();
  g.add(mesh(B(w, h, d), wall, [0, h / 2, 0]));
  g.add(mesh(B(w + 0.2, 0.35, d + 0.2), "#8a8f96", [0, 0.17, 0]));            // fondasi
  const rf = new THREE.Shape(); rf.moveTo(-d / 2 - 0.6, 0); rf.lineTo(0, 2.1); rf.lineTo(d / 2 + 0.6, 0); rf.lineTo(-d / 2 - 0.6, 0);
  const rg = new THREE.ExtrudeGeometry(rf, { depth: w + 0.9, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.9) / 2);
  g.add(mesh(rg, roof, [0, h, 0], { rot: [0, Math.PI / 2, 0] }));
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(0, 1.95); tri.lineTo(d / 2, 0);
  for (const s of [-1, 1]) g.add(mesh(new THREE.ShapeGeometry(tri), wall, [s * (w / 2 + 0.01), h, 0], { rot: [0, s * Math.PI / 2, 0] }));
  if (opt.snow) { const sn = new THREE.ExtrudeGeometry(rf, { depth: w + 1, bevelEnabled: false }); sn.translate(0, 0, -(w + 1) / 2); g.add(mesh(sn, "#f6f9fc", [0, h + 0.18, 0], { rot: [0, Math.PI / 2, 0], scale: [1, 0.35, 1] })); }
  const glass = opt.lit ? "#ffd98a" : "#9bc6e0";
  const win = (x: number) => {
    g.add(mesh(B(1.3, 1.15, 0.12), "#ffffff", [x, h * 0.58, d / 2 + 0.04]));
    g.add(mesh(B(1.08, 0.93, 0.1), glass, [x, h * 0.58, d / 2 + 0.07]));
    g.add(mesh(B(0.07, 0.93, 0.13), "#ffffff", [x, h * 0.58, d / 2 + 0.08]));
    g.add(mesh(B(1.08, 0.07, 0.13), "#ffffff", [x, h * 0.58, d / 2 + 0.08]));
    g.add(mesh(B(1.45, 0.1, 0.3), "#ffffff", [x, h * 0.58 - 0.62, d / 2 + 0.12]));
  };
  for (const x of w > 6 ? [-w * 0.3, w * 0.3] : [-w * 0.28]) win(x);
  g.add(mesh(B(1.35, 2.25, 0.12), "#ffffff", [w > 6 ? 0 : w * 0.18, 1.12 + 0.35, d / 2 + 0.04]));
  g.add(mesh(B(1.12, 2.05, 0.12), "#7b4b33", [w > 6 ? 0 : w * 0.18, 1.05 + 0.35, d / 2 + 0.07]));
  g.add(mesh(S(0.06, 1), "#e8c45a", [(w > 6 ? 0 : w * 0.18) + 0.38, 1.35, d / 2 + 0.16]));
  g.add(mesh(B(1.7, 0.2, 0.7), "#9aa0a6", [w > 6 ? 0 : w * 0.18, 0.1, d / 2 + 0.35]));
  if (opt.chimney !== false) g.add(mesh(B(0.6, 1.6, 0.6), "#8c5a44", [w * 0.28, h + 1.4, -d * 0.18]));
  root.add(at(g, p, ry)); return g;
};
/** tiang lampu jalan dengan kepala lampu */
export const streetLamp = (root: THREE.Group, p: V3, h = 4.2) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.08, 0.12, h), "#3a3f48", [0, h / 2, 0]));
  g.add(mesh(B(0.9, 0.08, 0.08), "#3a3f48", [0.4, h, 0]));
  g.add(mesh(B(0.42, 0.18, 0.3), "#3a3f48", [0.8, h - 0.05, 0]));
  const bulb = new THREE.Mesh(B(0.32, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.8) }));
  bulb.position.set(0.8, h - 0.16, 0); g.add(bulb);
  root.add(at(g, p)); return g;
};
/** untaian lampu antartiang (kesan hangat di markas) */
export const lightString = (root: THREE.Group, a: V3, b: V3, n = 9, sag = 0.6) => {
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - sag * Math.sin(Math.PI * t);
    const m = new THREE.Mesh(S(0.09, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.2) })); m.position.set(x, y, z); root.add(m);
  }
};

// ---------------- objek cerita (muncul per adegan sesuai naskah) ----------------
/** perahu kayu kecil */
export const boat = (root: THREE.Group, p: V3, ry = 0, s = 1, col = "#8a5a36") => {
  const g = new THREE.Group();
  g.add(mesh(B(4.2, 0.7, 1.5), col, [0, 0.35, 0]));
  g.add(mesh(new THREE.ConeGeometry(0.76, 1.3, 4), col, [2.7, 0.35, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.98] }));
  g.add(mesh(B(4.0, 0.08, 1.3), "#c9a06a", [0, 0.72, 0]));
  g.add(mesh(B(0.3, 0.12, 1.3), "#6b4426", [-0.6, 0.8, 0]));
  g.add(mesh(C(0.05, 0.05, 2.6), "#5a3b22", [1.4, 0.95, 0.4], { rot: [0.5, 0, 0.9] })); // dayung
  root.add(at(g, p, ry, s)); return g;
};
/** kapal layar kayu (cerita rakyat / perantau) */
export const sailShip = (root: THREE.Group, p: V3, ry = 0, s = 1, sail = "#f3ead6") => {
  const g = new THREE.Group();
  g.add(mesh(B(16, 2.6, 5), "#7a4a2a", [0, 1.3, 0]));
  g.add(mesh(new THREE.ConeGeometry(2.55, 5, 4), "#7a4a2a", [10.4, 1.3, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.98] }));
  g.add(mesh(B(16.4, 0.4, 5.2), "#4a2c18", [0, 0.2, 0]));
  g.add(mesh(B(15, 0.2, 4.6), "#c9a06a", [0, 2.6, 0]));
  g.add(mesh(B(4, 2, 4.4), "#8a5a36", [-6, 3.6, 0]));
  for (const [x, h] of [[1.5, 11], [-2.5, 8.5]] as const) {
    g.add(mesh(C(0.14, 0.18, h), "#5a3b22", [x, 2.6 + h / 2, 0]));
    g.add(mesh(B(0.12, h * 0.62, 4.2), sail, [x + 0.35, 2.6 + h * 0.55, 0], { scale: [1, 1, 1] }));
    g.add(mesh(B(0.14, 0.14, 4.6), "#5a3b22", [x, 2.6 + h * 0.88, 0]));
  }
  g.add(mesh(B(1.3, 0.8, 0.05), "#d23b35", [1.5, 14, 0.4]));
  for (let i = 0; i < 6; i++) g.add(mesh(C(0.2, 0.2, 0.08, 12), "#2b2224", [-5 + i * 2.2, 1.7, 2.52], { rot: [Math.PI / 2, 0, 0] }));
  root.add(at(g, p, ry, s)); return g;
};
/** orang yang membatu (bersujud) – batu karang berbentuk manusia */
export const stoneFigure = (root: THREE.Group, p: V3, ry = 0, s = 1) => {
  const g = new THREE.Group(), st = "#8d9096", dk = "#6f7278";
  g.add(mesh(S(1, 1), dk, [0, 0.25, 0], { scale: [1.6, 0.5, 1.3] }));
  g.add(mesh(S(1, 2), st, [0, 0.75, -0.1], { scale: [0.62, 0.55, 0.85], rot: [0.5, 0, 0] }));
  g.add(mesh(S(0.34, 2), st, [0, 0.62, 0.75]));
  for (const x of [-0.42, 0.42]) g.add(mesh(C(0.12, 0.14, 0.9, 8), st, [x, 0.45, 0.55], { rot: [1.1, 0, 0] }));
  for (const x of [-0.3, 0.3]) g.add(mesh(B(0.3, 0.3, 0.9), dk, [x, 0.35, -0.55]));
  const q = rng(4);
  for (let i = 0; i < 5; i++) g.add(mesh(S(0.25 + q() * 0.3, 0), dk, [(q() - 0.5) * 2.4, 0.15, (q() - 0.5) * 1.8]));
  root.add(at(g, p, ry, s)); return g;
};
/** peti harta berisi koin emas */
export const chest = (root: THREE.Group, p: V3, ry = 0, s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(B(1.3, 0.7, 0.8), "#8a5a2a", [0, 0.35, 0]));
  for (const x of [-0.45, 0.45]) g.add(mesh(B(0.1, 0.72, 0.82), "#d9a93a", [x, 0.36, 0]));
  g.add(mesh(B(1.32, 0.12, 0.82), "#6b4220", [0, 0.92, -0.32], { rot: [-1.1, 0, 0] }));
  g.add(mesh(B(1.2, 0.18, 0.7), "#f2c94c", [0, 0.72, 0]));
  const q = rng(8);
  for (let i = 0; i < 9; i++) g.add(mesh(C(0.11, 0.11, 0.04, 12), "#f2c94c", [(q() - 0.5) * 1.6, 0.03, 0.55 + q() * 0.5], { rot: [0, 0, 0] }));
  g.add(mesh(S(0.12, 1), "#e2453c", [0.2, 0.85, 0.1]));
  g.add(mesh(S(0.1, 1), "#3fa0e0", [-0.25, 0.84, 0.05]));
  root.add(at(g, p, ry, s)); return g;
};
/** kuda */
export const horse = (root: THREE.Group, p: V3, ry = 0, s = 1, col = "#8a5532", mane = "#3a2418") => {
  const g = new THREE.Group();
  g.add(mesh(S(1, 2), col, [0, 1.45, 0], { scale: [1.15, 0.55, 0.5] }));
  const neck = mesh(C(0.22, 0.3, 1.1, 10), col, [0.95, 1.95, 0], { rot: [0, 0, -0.55] }); g.add(neck);
  g.add(mesh(B(0.75, 0.32, 0.32), col, [1.45, 2.35, 0], { rot: [0, 0, -0.35] }));
  g.add(mesh(B(0.12, 0.6, 0.12), mane, [0.85, 2.15, 0], { rot: [0, 0, -0.55] }));
  for (const z of [-0.1, 0.1]) g.add(mesh(new THREE.ConeGeometry(0.06, 0.2, 6), col, [1.2, 2.62, z]));
  for (const z of [-0.16, 0.16]) g.add(mesh(S(0.05, 1), "#1c0609", [1.55, 2.45, z]));
  for (const [x, z] of [[0.75, 0.2], [0.75, -0.2], [-0.75, 0.2], [-0.75, -0.2]] as const) {
    g.add(mesh(C(0.1, 0.08, 1.2, 8), col, [x, 0.6, z]));
    g.add(mesh(C(0.11, 0.11, 0.14, 8), "#2b2224", [x, 0.07, z]));
  }
  g.add(mesh(C(0.05, 0.16, 0.9, 8), mane, [-1.25, 1.25, 0], { rot: [0, 0, -0.5] }));
  root.add(at(g, p, ry, s)); return g;
};
/** api unggun (berkedip lewat tick) */
export const campfire = (root: THREE.Group, p: V3, s = 1) => {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(mesh(C(0.08, 0.08, 1.1, 8), "#5a3b22", [0, 0.1, 0], { rot: [Math.PI / 2, (i * Math.PI) / 4, 0] }));
  const q = rng(2);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.add(mesh(S(0.14, 0), "#7a7d82", [Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62], { scale: [1, 0.7, 1 + q() * 0.3] })); }
  const flame = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.1, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.2), toneMapped: true }));
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.6), toneMapped: true }));
  f1.position.y = 0.6; f2.position.y = 0.48; flame.add(f1, f2); g.add(flame);
  const glow = new THREE.PointLight("#ff9a3c", 6, 9); glow.position.y = 0.9; g.add(glow);
  root.add(at(g, p, 0, s));
  return { g, tick: (t: number) => { const k = 1 + 0.18 * Math.sin(t * 17) + 0.1 * Math.sin(t * 29); flame.scale.set(1, k, 1); glow.intensity = 5 + 2 * Math.sin(t * 13); } };
};
/** batu karang besar */
export const rock = (root: THREE.Group, p: V3, s = 1, seed = 1, col = "#8d8a84") => {
  const q = rng(seed);
  const m = mesh(S(1, 0), col, [p[0], 0.5 * s, p[2]], { scale: [s * (1.2 + q() * 0.6), s * (0.9 + q() * 0.7), s * (1 + q() * 0.5)], rot: [q(), q() * 6, q()] });
  root.add(m); return m;
};
/** obor bertiang (menyala, berkedip) */
export const torchPost = (root: THREE.Group, p: V3, h = 2.4) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.07, 0.09, h, 8), "#5a3b22", [0, h / 2, 0]));
  g.add(mesh(C(0.16, 0.1, 0.3, 10), "#3a2a20", [0, h, 0]));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.55, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.3, 0.3) }));
  fl.position.y = h + 0.4; g.add(fl);
  root.add(at(g, p));
  return { g, tick: (t: number) => { fl.scale.set(1, 1 + 0.2 * Math.sin(t * 19 + p[0]), 1); } };
};
/** bendera perang di tiang */
export const banner = (root: THREE.Group, p: V3, col = "#d23b35", h = 6) => {
  const g = new THREE.Group();
  g.add(mesh(C(0.06, 0.08, h, 8), "#5a3b22", [0, h / 2, 0]));
  const f = mesh(B(0.05, 2.2, 1.3), col, [0, h - 1.3, 0.68]); g.add(f);
  root.add(at(g, p));
  return { g, tick: (t: number) => { f.rotation.y = 0.18 * Math.sin(t * 3 + p[0]); } };
};
/** tenda perang segitiga */
export const warTent = (root: THREE.Group, p: V3, col = "#d8c8a0", ry = 0, s = 1) => {
  const g = new THREE.Group();
  const sh = new THREE.Shape([new THREE.Vector2(-1.8, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(0, 2.4)]);
  g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false }), col, [0, 0, -1.7]));
  g.add(mesh(B(0.9, 1.4, 0.05), "#3a2a20", [0, 0.7, 1.72]));
  root.add(at(g, p, ry, s)); return g;
};
/** gunung berpuncak */
export const mountain = (root: THREE.Group, p: V3, r = 30, h = 40, col = "#6f8f5a", snow = true) => {
  root.add(mesh(new THREE.ConeGeometry(r, h, 7), col, [p[0], h / 2 - 2, p[2]], { shadow: false }));
  if (snow) root.add(mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, 7), "#f1f5fa", [p[0], h * 0.86 - 2, p[2]], { shadow: false }));
};
/** dinding batu bata / benteng dengan gerigi */
export const fortWall = (root: THREE.Group, c: V3, w = 40, h = 7, col = "#a8957a") => {
  root.add(mesh(B(w, h, 2.4), col, [c[0], h / 2, c[2]]));
  for (let x = -w / 2 + 1; x < w / 2; x += 2.4) root.add(mesh(B(1.2, 1.1, 2.4), col, [c[0] + x, h + 0.55, c[2]]));
};
/** menara jaga bulat */
export const tower = (root: THREE.Group, p: V3, h = 14, col = "#b09c78") => {
  const g = new THREE.Group();
  g.add(mesh(C(2.6, 3, h, 16), col, [0, h / 2, 0]));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.add(mesh(B(0.9, 1, 0.9), col, [Math.cos(a) * 2.6, h + 0.5, Math.sin(a) * 2.6])); }
  g.add(mesh(new THREE.ConeGeometry(3.2, 3.6, 16), "#9c4a36", [0, h + 3, 0]));
  for (const y of [h * 0.4, h * 0.7]) g.add(mesh(B(0.6, 1.1, 0.1), "#2b2224", [0, y, 3.0]));
  root.add(at(g, p)); return g;
};
/** candi bertingkat dengan stupa */
export const temple = (root: THREE.Group, p: V3, s = 1, col = "#8f8a7c") => {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(mesh(B(20 - i * 3.4, 2, 20 - i * 3.4), i % 2 ? col : "#7f7a6e", [0, 1 + i * 2, 0]));
  g.add(mesh(S(2.6, 2), col, [0, 11.2, 0], { scale: [1, 0.85, 1] }));
  g.add(mesh(C(0.25, 0.6, 3, 10), col, [0, 13.8, 0]));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(mesh(S(0.8, 1), col, [Math.cos(a) * 6.5, 9.6, Math.sin(a) * 6.5], { scale: [1, 1.2, 1] })); }
  g.add(mesh(B(3.4, 10, 4), "#7f7a6e", [0, 4, 9.6], { rot: [0.78, 0, 0] })); // tangga
  root.add(at(g, p, 0, s)); return g;
};
/** singgasana */
export const throne = (root: THREE.Group, p: V3, s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(B(3.4, 0.5, 2.4), "#7a3a2a", [0, 0.25, 0]));
  g.add(mesh(B(1.6, 0.6, 1.2), "#c9932e", [0, 0.8, 0]));
  g.add(mesh(B(1.7, 2.6, 0.3), "#c9932e", [0, 1.8, -0.55]));
  g.add(mesh(S(0.3, 1), "#e2453c", [0, 3.2, -0.55]));
  for (const x of [-0.85, 0.85]) g.add(mesh(B(0.2, 0.6, 1.2), "#a87a22", [x, 1.25, 0]));
  root.add(at(g, p, 0, s)); return g;
};
/** dermaga kayu */
export const pier = (root: THREE.Group, p: V3, len = 30, w = 5) => {
  root.add(mesh(B(w, 0.3, len), "#a0784a", [p[0], 0.15, p[2] - len / 2]));
  for (let z = 0; z < len; z += 3) for (const x of [-w / 2, w / 2]) root.add(mesh(C(0.18, 0.18, 2.4, 8), "#6b4a32", [p[0] + x, -0.6, p[2] - z]));
};
