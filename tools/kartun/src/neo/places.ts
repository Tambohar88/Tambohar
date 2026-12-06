// Pustaka lokasi NEO: setiap lokasi dibangun di petaknya sendiri (jarak 400 m), kamera selalu menghadap -z.
import * as THREE from "three";
import { V3, rng, mesh } from "../cartoon/engine";
import { roundTree } from "../cartoon/props3d";
import * as P from "./props";
import type { PlaceId } from "./types";

export interface Place { stage: V3; up?: number; tick?: (t: number) => void; ground: string }
type Build = (root: THREE.Group, X: number) => Place;

const SNOW = ["#f1f5fa", "#c9d8ea"], ICEHILL = ["#e4edf7", "#d2e0ef", "#eef3f9"];

const B: Record<PlaceId, Build> = {
  "es-basis": (root, X) => {
    P.patch(root, [X, 0, 0], 199, ...(SNOW as [string, string]), 4); P.ring(root, [X, 0, 0], ICEHILL, 110);
    P.home(root, [X - 7, 0, -11], "#6f8a52", "#3f5a34", 8, 5, 3.2, 0.12, { snow: true, lit: true, chimney: false });
    P.home(root, [X + 7.5, 0, -13], "#8a9a62", "#4f6a3c", 7, 5, 3, -0.15, { snow: true, lit: true, chimney: false });
    P.home(root, [X + 1, 0, -26], "#7a8a5a", "#3f5a34", 10, 6, 3.4, 0, { snow: true, lit: true, chimney: false });
    for (const [x, z, s] of [[-12.5, -5, 1], [11, -6, 0.9], [-3, -18, 1.1]] as const) P.tent(root, [X + x, 0, z], "#c24a2e", s, x * 0.1);
    P.flagpole(root, [X + 3.2, 0, -7], ["#d23b35", "#ffffff", "#2f5fa8"]);
    for (const [x, z] of [[-4, -4], [4.5, -3.5], [-9, -15], [10, -18]] as const) P.lamp(root, [X + x, 0, z]);
    P.lightString(root, [X - 4, 3.3, -4], [X + 4.5, 3.3, -3.5]); P.lightString(root, [X - 9, 3.3, -15], [X - 4, 3.3, -4]);
    for (const [x, z, s] of [[-2.4, -6.5, 0.9], [-1.5, -6.9, 0.7], [6.3, -9.5, 1]] as const) P.crate(root, [X + x, 0, z], s);
    P.snowcat(root, [X - 14, 0, -20], 0.5);
    const { flag } = P.flagpole(root, [X + 20, 0, -30], ["#e8c45a", "#2f5fa8"], 7);
    return { stage: [X, 0, 0], ground: SNOW[0], tick: (t) => { flag.rotation.y = 0.12 * Math.sin(t * 3); } };
  },
  "es-kapal": (root, X) => {
    P.patch(root, [X, 0, 0], 199, ...(SNOW as [string, string]), 5); P.sea(root, [X, 0, -9], 340, 220);
    P.ship(root, [X - 2, 0, -30], 0.08, "#6c7480", 1);
    const pl = P.plane(root, [X + 6, 0, -8], 2.6, "#e07a2e", 0.9);
    P.plane(root, [X - 8, 0, -11], 2.2, "#c94a3a", 0.8);
    for (const [x, z, s, sd] of [[18, -40, 2, 1], [-30, -60, 3, 2], [40, -90, 4, 3], [-8, -55, 1.5, 4]] as const) P.iceChunk(root, [X + x, 0, z], s, sd);
    P.ring(root, [X, 0, -40], ICEHILL, 199, 10, 6, 18, 30);
    P.flagpole(root, [X + 11, 0, -14], ["#d23b35", "#ffffff"]);
    return { stage: [X, 0, 0], ground: SNOW[0], tick: (t) => { pl.prop.rotation.x = t * 25; } };
  },
  "es-dinding": (root, X) => {
    P.patch(root, [X, 0, 0], 199, ...(SNOW as [string, string]), 6);
    P.iceWall(root, [X, 0, -34], 130, 46, 3);
    P.tent(root, [X - 6, 0, -9], "#c24a2e", 1.2, 0.2); P.tent(root, [X + 7, 0, -12], "#d9752e", 1, -0.2);
    P.snowcat(root, [X - 11, 0, -5], 0.7);
    for (const [x, z] of [[-3, -5], [4, -6], [9, -8], [-9, -12]] as const) P.lamp(root, [X + x, 0, z], 2.6);
    return { stage: [X, 0, 0], up: 8, ground: SNOW[0] };
  },
  "es-padang": (root, X) => {
    P.patch(root, [X, 0, 0], 199, ...(SNOW as [string, string]), 7); P.ring(root, [X, 0, 0], ICEHILL, 90, 14, 9, 20, 30);
    const q = rng(5);
    for (let i = 0; i < 12; i++) P.iceChunk(root, [X + (q() - 0.5) * 60, 0, -8 - q() * 50], 0.6 + q() * 1.6, i);
    for (let i = 0; i < 9; i++) P.penguin(root, [X + 5 + (q() - 0.5) * 8, 0, -7 - q() * 6], (q() - 0.5) * 1.5, 0.9 + q() * 0.3);
    return { stage: [X, 0, 0], ground: SNOW[0] };
  },
  "es-hijau": (root, X) => {
    P.patch(root, [X, 0, 0], 199, ...(SNOW as [string, string]), 8);
    P.patch(root, [X, 0, -22], 40, "#9ed67a", "#6fae55", 9);
    for (const [x, z, w, h, c] of [[-22, -40, 14, 5, "#8fcf6e"], [18, -44, 16, 6, "#7bbf5e"], [-2, -52, 18, 7, "#a5dc84"], [30, -30, 10, 4, "#8fcf6e"], [-32, -28, 10, 4, "#7bbf5e"]] as const)
      root.add(mesh(new THREE.IcosahedronGeometry(1, 3), c, [X + x, -1, z], { scale: [w, h, w * 0.7], shadow: false }));
    P.ring(root, [X, 0, 0], ICEHILL, 130);
    root.add(mesh(new THREE.CircleGeometry(9, 40), "#7fd0e6", [X + 2, 0.03, -24], { rot: [-Math.PI / 2, 0, 0], shadow: false }));
    for (const [x, z, s, sd] of [[-10, -18, 1, 1], [9, -14, 0.8, 2], [-4, -34, 1.2, 3], [14, -30, 1, 4], [-16, -30, 1.1, 5], [3, -12, 0.7, 6]] as const) roundTree(root, [X + x, 0, z], s, sd, "#5fae4a");
    for (const [x, z, sd] of [[-6, -6, 1], [5, -5, 2], [12, -9, 3]] as const) P.iceChunk(root, [X + x, 0, z], 1.4, sd);
    return { stage: [X, 0, 0], ground: SNOW[0] };
  },
  "desa-rumah": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#a8c97a", "#86a85e", 10); P.ring(root, [X, 0, 0], ["#7fa95c", "#6c9a50", "#8fb86a"], 110);
    P.home(root, [X - 7, 0, -10], "#efe2c6", "#b5533c", 7, 5, 3, 0.15);
    P.home(root, [X + 7, 0, -12], "#e6d6b8", "#9c4a36", 8, 6, 3.2, -0.1);
    P.home(root, [X - 1, 0, -24], "#f1e6cf", "#b5533c", 9, 6, 3.2, 0);
    for (const [x, z, s, sd] of [[-14, -6, 1, 1], [13, -4, 0.9, 2], [-4, -14, 0.7, 3], [17, -22, 1.2, 4], [-17, -24, 1.1, 5]] as const) roundTree(root, [X + x, 0, z], s, sd);
    P.palm(root, [X + 3.5, 0, -6], 0.8);
    return { stage: [X, 0, 0], ground: "#a8c97a" };
  },
  "desa-sawah": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#9cbf6a", "#7a9e50", 11); P.ring(root, [X, 0, 0], ["#5f8f4a", "#6f9f56", "#4f7f40"], 120, 12, 4, 26, 30);
    P.rice(root, [X, 0, 0], 80, 50);
    P.home(root, [X + 12, 0, -40], "#e6d6b8", "#7a5a3a", 5, 4, 2.4, -0.3);
    for (const [x, z] of [[-16, -45], [20, -48], [-30, -50]] as const) P.palm(root, [X + x, 0, z], 1);
    return { stage: [X, 0, 0], ground: "#9cbf6a" };
  },
  "desa-pasar": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#d8c39a", "#b9a27a", 12); P.ring(root, [X, 0, 0], ["#7fa95c", "#6c9a50"], 110);
    for (const [x, z, c, r] of [[-5, -5, "#d9453a", 0.3], [0, -7, "#2f7fc2", 0], [5, -5, "#e0b93a", -0.3], [-8, -12, "#7fbf4a", 0.2], [8, -12, "#d9453a", -0.2]] as const) P.stall(root, [X + x, 0, z], c, r);
    P.home(root, [X - 4, 0, -22], "#efe2c6", "#b5533c", 10, 6, 3.6, 0); P.home(root, [X + 10, 0, -24], "#e6d6b8", "#9c4a36", 7, 5, 3, -0.2);
    for (const [x, z] of [[-14, -14], [15, -16]] as const) roundTree(root, [X + x, 0, z], 1, x > 0 ? 2 : 3);
    return { stage: [X, 0, 0], ground: "#d8c39a" };
  },
  "desa-hutan": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#7fa95c", "#5f8a46", 13); P.ring(root, [X, 0, 0], ["#4f7f40", "#3f6f36", "#5f8f4a"], 80, 14, 8, 30, 30);
    const q = rng(9);
    for (let i = 0; i < 26; i++) { const x = (q() - 0.5) * 50, z = -5 - q() * 45; if (Math.abs(x) < 3 && z > -9) continue; roundTree(root, [X + x, 0, z], 0.9 + q() * 0.7, i + 1, q() > 0.5 ? "#4f8f40" : "#5fa04a"); }
    return { stage: [X, 0, 0], ground: "#7fa95c" };
  },
  "kota-jalan": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#b9b6ae", "#9a978f", 14);
    P.road(root, [X, 0, -60], 260, 9, Math.PI / 2 * 0);
    const q = rng(3), cols = ["#c9b49a", "#9fb4c9", "#d9a38a", "#b8c9a0", "#e0d2b8", "#a7a0c4"];
    for (let i = 0; i < 9; i++) { P.building(root, [X - 13 - q() * 3, 0, -8 - i * 13], 9, 10, 10 + q() * 26, cols[i % 6], i); P.building(root, [X + 13 + q() * 3, 0, -8 - i * 13], 9, 10, 10 + q() * 26, cols[(i + 3) % 6], i + 20); }
    for (let i = 0; i < 5; i++) { P.streetLamp(root, [X - 5.6, 0, -4 - i * 14]); P.streetLamp(root, [X + 5.6, 0, -10 - i * 14]); }
    const cars = [P.car(root, [X - 2.2, 0, -14], "#d9453a", Math.PI / 2), P.car(root, [X + 2.2, 0, -30], "#3f6fb5", -Math.PI / 2), P.car(root, [X - 2.2, 0, -44], "#e0b93a", Math.PI / 2)];
    return { stage: [X, 0, 0], ground: "#b9b6ae", tick: (t) => { cars[0].position.z = -14 - ((t * 5) % 60); cars[1].position.z = -60 + ((t * 4) % 50); cars[2].position.z = -44 - ((t * 6) % 40); } };
  },
  "kota-gedung": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#c4c1b8", "#a19e96", 15);
    const q = rng(11), cols = ["#9fb4c9", "#c9b49a", "#7f93ab", "#b8c9d9"];
    P.building(root, [X, 0, -24], 14, 12, 62, "#8fa6bf", 99);
    for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (q() - 0.5) * 2.4, d = 30 + q() * 40; P.building(root, [X + Math.cos(a) * d, 0, -16 + Math.sin(a) * d], 8 + q() * 6, 8 + q() * 6, 18 + q() * 40, cols[i % 4], i + 40); }
    for (const [x, z] of [[-6, -6], [6, -6]] as const) roundTree(root, [X + x, 0, z], 0.7, x > 0 ? 7 : 8);
    return { stage: [X, 0, 0], up: 14, ground: "#c4c1b8" };
  },
  "kota-taman": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#8cc06a", "#6fa052", 16);
    const q = rng(13), cols = ["#c9b49a", "#9fb4c9", "#d9a38a"];
    for (let i = 0; i < 10; i++) P.building(root, [X - 60 + i * 13, 0, -70 - q() * 10], 10, 10, 14 + q() * 30, cols[i % 3], i + 60);
    for (const [x, z, s, sd] of [[-9, -8, 1, 1], [10, -9, 1.1, 2], [-15, -20, 1.2, 3], [16, -22, 1, 4], [0, -30, 1.3, 5]] as const) roundTree(root, [X + x, 0, z], s, sd);
    P.bench(root, [X - 4, 0, -4.5], 0.2); P.bench(root, [X + 4, 0, -5], -0.2);
    root.add(mesh(new THREE.CircleGeometry(4, 32), "#7fc6e6", [X, 0.03, -16], { rot: [-Math.PI / 2, 0, 0], shadow: false }));
    for (const [x, z] of [[-6, -12], [6, -12]] as const) P.lamp(root, [X + x, 0, z], 3.4);
    return { stage: [X, 0, 0], ground: "#8cc06a" };
  },
  pantai: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#eed9a6", "#d8c08a", 17); P.sea(root, [X, 0, -14], 340, 220);
    for (const [x, z, s] of [[-8, -6, 1], [9, -8, 1.2], [-15, -10, 0.9], [16, -4, 1]] as const) P.palm(root, [X + x, 0, z], s);
    P.ship(root, [X + 10, 0, -70], -0.3, "#c94a3a", 0.8);
    return { stage: [X, 0, 0], ground: "#eed9a6" };
  },
};

export const PLACE_IDS = Object.keys(B) as PlaceId[];
/** bangun hanya lokasi yang dipakai cerita; kembalikan peta lokasi */
export const buildPlaces = (root: THREE.Group, used: PlaceId[]) => {
  const out = new Map<PlaceId, Place>();
  for (const id of used) if (!out.has(id)) out.set(id, (B[id] ?? B["es-basis"])(root, out.size * 400));
  return out;
};
