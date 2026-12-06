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
  laut: (root, X) => {
    // di atas geladak kapal layar, laut lepas di sekeliling
    const sea0 = P.sea(root, [X, 0, 150], 420, 420); sea0.position.y = -1.6;
    const g = new THREE.Group(); g.position.set(X, 0, 0);
    g.add(mesh(new THREE.BoxGeometry(9, 0.3, 26), "#c9a06a", [0, -0.15, -8]));
    g.add(mesh(new THREE.BoxGeometry(9.6, 1.6, 27), "#7a4a2a", [0, -1.1, -8]));
    for (const x of [-4.55, 4.55]) { g.add(mesh(new THREE.BoxGeometry(0.2, 0.9, 26), "#6b4426", [x, 0.45, -8])); for (let i = 0; i < 9; i++) g.add(mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), "#5a3b22", [x, 0.45, 3 - i * 3])); }
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.28, 16, 12), "#5a3b22", [0, 8, -6]));
    const sail = mesh(new THREE.BoxGeometry(7, 9, 0.12), "#f3ead6", [0, 9, -6.4]); g.add(sail);
    g.add(mesh(new THREE.BoxGeometry(7.6, 0.18, 0.18), "#5a3b22", [0, 13.6, -6.3]));
    g.add(mesh(new THREE.BoxGeometry(1.4, 0.9, 0.05), "#d23b35", [0.7, 16.3, -6]));
    for (const [x, z] of [[-2.8, -2.5], [2.9, -3.2]] as const) P.crate(g, [x, 0, z], 0.8);
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 14), "#8a5a36", [-3, 0.5, -10]));
    root.add(g);
    P.sailShip(root, [X + 40, -1.6, -120], -0.4, 1.3); 
    root.add(mesh(new THREE.IcosahedronGeometry(1, 3), "#6fae55", [X - 70, -6, -230], { scale: [60, 14, 30], shadow: false }));
    return { stage: [X, 0, 0], ground: "#c9a06a", tick: (t) => { g.rotation.z = 0.025 * Math.sin(t * 0.9); g.position.y = 0.12 * Math.sin(t * 1.3); sail.scale.z = 1 + 0.6 * Math.sin(t * 2); } };
  },
  "pantai-karang": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#e6cf98", "#c9b07a", 18); P.sea(root, [X, 0, -12], 340, 220);
    for (const [x, z, s, sd] of [[-9, -9, 2.6, 1], [11, -11, 3.2, 2], [-16, -16, 4, 3], [4, -20, 2.2, 4], [20, -6, 2, 5], [-5, -4.5, 1, 6], [7.5, -5, 1.2, 7]] as const) P.rock(root, [X + x, 0, z], s, sd);
    root.add(mesh(new THREE.IcosahedronGeometry(1, 1), "#7d7a73", [X - 46, -2, -40], { scale: [26, 30, 22] }));
    root.add(mesh(new THREE.IcosahedronGeometry(1, 1), "#8d8a84", [X + 50, -2, -50], { scale: [24, 22, 20] }));
    for (const [x, z, s] of [[-14, -2, 1], [16, -1, 1.1]] as const) P.palm(root, [X + x, 0, z], s);
    return { stage: [X, 0, 0], ground: "#e6cf98" };
  },
  istana: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#cdbb98", "#b09c78", 19); P.ring(root, [X, 0, 0], ["#7fa95c", "#6c9a50", "#8fb86a"], 110);
    const g = new THREE.Group(); g.position.set(X, 0, -20);
    g.add(mesh(new THREE.BoxGeometry(22, 1.2, 14), "#a8957a", [0, 0.6, 0]));
    for (let i = 0; i < 6; i++) for (const z of [-5, 5]) g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 6, 12), "#7a3a2a", [-9 + i * 3.6, 4.2, z]));
    g.add(mesh(new THREE.ConeGeometry(15, 4, 4), "#5a3a2a", [0, 9, 0], { rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.68] }));
    g.add(mesh(new THREE.ConeGeometry(7, 4.4, 4), "#4a2c20", [0, 12.4, 0], { rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.7] }));
    g.add(mesh(new THREE.SphereGeometry(0.5, 12, 8), "#e8c45a", [0, 14.8, 0]));
    g.add(mesh(new THREE.BoxGeometry(23, 0.5, 15), "#e8c45a", [0, 7.25, 0]));
    root.add(g);
    for (const x of [-4.2, 4.2]) { // gerbang candi bentar
      const gt = new THREE.Group(); gt.position.set(X + x, 0, -9);
      for (let i = 0; i < 4; i++) gt.add(mesh(new THREE.BoxGeometry(3 - i * 0.6, 2.2, 2.2 - i * 0.4), i % 2 ? "#b5533c" : "#9c4a36", [x > 0 ? -i * 0.25 : i * 0.25, 1.1 + i * 2.2, 0]));
      root.add(gt);
    }
    for (const [x, z, s, sd] of [[-14, -6, 1, 1], [14, -8, 1.1, 2], [-18, -26, 1.2, 3], [19, -28, 1, 4]] as const) roundTree(root, [X + x, 0, z], s, sd);
    for (const x of [-7, 7]) P.lamp(root, [X + x, 0, -5], 2.8);
    return { stage: [X, 0, 0], ground: "#cdbb98" };
  },
  gunung: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#8fae6a", "#6f8f52", 20);
    for (const [x, z, r, h, c] of [[-40, -120, 45, 70, "#6f8f5a"], [30, -150, 60, 95, "#5f7f52"], [90, -110, 40, 60, "#7f9f62"], [-100, -160, 55, 80, "#6a8a56"]] as const) P.mountain(root, [X + x, 0, z], r, h, c);
    root.add(mesh(new THREE.PlaneGeometry(3.2, 70), "#c9b088", [X, 0.02, -35], { rot: [-Math.PI / 2, 0, 0], shadow: false }));
    for (const [x, z, s] of [[-6, -6, 1.1], [7, -9, 1.3], [-11, -18, 1.5], [12, -22, 1.4], [-4, -30, 1.2], [5, -40, 1.6]] as const) root.add(mesh(new THREE.ConeGeometry(1.6 * s, 5 * s, 8), "#3f6f3a", [X + x, 2.5 * s, z]));
    for (const [x, z, s, sd] of [[-3, -3.5, 0.6, 1], [4, -5, 0.8, 2], [-9, -11, 1.4, 3]] as const) P.rock(root, [X + x, 0, z], s, sd);
    return { stage: [X, 0, 0], up: 6, ground: "#8fae6a" };
  },
  "kota-kuno": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#c4b293", "#a8957a", 21); P.ring(root, [X, 0, 0], ["#7fa95c", "#6c9a50"], 120);
    root.add(mesh(new THREE.PlaneGeometry(7, 120), "#a8a092", [X, 0.02, -50], { rot: [-Math.PI / 2, 0, 0], shadow: false }));
    const cols = ["#efe2c6", "#e6d6b8", "#f1e6cf", "#e0cfae"];
    for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) P.home(root, [X + sd * (8 + (i % 2)), 0, -6 - i * 10], cols[(i + (sd > 0 ? 1 : 0)) % 4], i % 2 ? "#9c4a36" : "#b5533c", 7, 6, 3.4, (sd * -Math.PI) / 2);
    for (const [x, z, c] of [[-4.5, -8, "#d9453a"], [4.5, -14, "#e0b93a"]] as const) P.stall(root, [X + x, 0, z], c, x > 0 ? -0.4 : 0.4);
    P.fortWall(root, [X, 0, -70], 60, 8);
    for (const [x, z] of [[-4, -4], [4, -6], [-4, -22], [4, -26]] as const) P.lamp(root, [X + x, 0, z], 2.8);
    return { stage: [X, 0, 0], ground: "#c4b293" };
  },
  ruang: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#7a8a5a", "#5f7044", 22);
    root.add(mesh(new THREE.BoxGeometry(16, 0.2, 12), "#b08a5a", [X, 0.1, -3]));
    root.add(mesh(new THREE.BoxGeometry(16, 5.5, 0.3), "#e8d8b8", [X, 2.75, -9]));
    for (const sd of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(0.3, 5.5, 12), "#dccaa6", [X + sd * 8, 2.75, -3]));
    root.add(mesh(new THREE.BoxGeometry(2.6, 1.8, 0.1), "#a9d2ef", [X + 3.5, 3, -8.8]));
    root.add(mesh(new THREE.BoxGeometry(2.8, 0.15, 0.2), "#6b4426", [X + 3.5, 2.05, -8.75]));
    root.add(mesh(new THREE.BoxGeometry(1.6, 3.2, 0.1), "#6b4426", [X - 4.5, 1.7, -8.8]));
    root.add(mesh(new THREE.BoxGeometry(3, 0.15, 1.6), "#8a5a36", [X + 3.5, 1.1, -5.5]));
    for (const [x, z] of [[2.2, -4.9], [4.8, -4.9]] as const) root.add(mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), "#6b4426", [X + x, 0.55, z]));
    root.add(mesh(new THREE.BoxGeometry(2.4, 0.9, 1), "#9a6a3a", [X - 5.5, 0.55, -7.8]));
    P.lamp(root, [X + 3.5, 1.2, -5.5], 0.6);
    root.add(mesh(new THREE.BoxGeometry(3.6, 0.04, 2.4), "#b5533c", [X - 0.5, 0.22, -2.5], { shadow: false }));
    return { stage: [X, 0.2, 0], ground: "#b08a5a" };
  },
  balairung: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#8fa86a", "#6f8f52", 23);
    root.add(mesh(new THREE.BoxGeometry(22, 0.3, 26), "#cdbb98", [X, 0.15, -8]));
    root.add(mesh(new THREE.BoxGeometry(3.2, 0.04, 22), "#a83232", [X, 0.32, -8], { shadow: false }));
    root.add(mesh(new THREE.BoxGeometry(22, 9, 0.4), "#e6d6b8", [X, 4.5, -21]));
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) root.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 8.5, 14), "#7a3a2a", [X + sd * 6, 4.25, 2 - i * 5]));
    root.add(mesh(new THREE.BoxGeometry(23, 0.6, 27), "#5a3a2a", [X, 8.8, -8]));
    root.add(mesh(new THREE.BoxGeometry(8, 1.2, 4), "#b09c78", [X, 0.6, -17]));
    P.throne(root, [X, 1.2, -17.5], 1.2);
    for (const sd of [-1, 1]) { P.banner(root, [X + sd * 3.5, 1.2, -18.5], "#c9932e", 6); P.lamp(root, [X + sd * 4.5, 0.3, -12], 2.2); }
    return { stage: [X, 0.3, 0], ground: "#cdbb98" };
  },
  "medan-perang": (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#b8a078", "#957a58", 24); P.ring(root, [X, 0, 0], ["#8a7a5a", "#7a6a4a", "#9a8a6a"], 100, 12, 4, 18, 22);
    for (const [x, z, ry] of [[-14, -18, 0.3], [-20, -26, 0.1], [16, -22, -0.3], [22, -32, -0.1]] as const) P.warTent(root, [X + x, 0, z], "#d8c8a0", ry);
    const fl = [[-8, -10, "#d23b35"], [9, -12, "#2f5fa8"], [-3, -28, "#d23b35"], [5, -34, "#2f5fa8"]] as const;
    const bs = fl.map(([x, z, c]) => P.banner(root, [X + x, 0, z], c, 6));
    for (const [x, z, s, sd] of [[-6, -6, 0.7, 1], [7, -5, 0.6, 2], [2, -16, 1, 3], [-12, -9, 0.8, 4]] as const) P.rock(root, [X + x, 0, z], s, sd, "#7d7468");
    for (let i = 0; i < 4; i++) root.add(mesh(new THREE.IcosahedronGeometry(1, 2), "#6f6a66", [X - 30 + i * 22, 6 + i * 2, -80 - i * 6], { scale: [8, 10, 8], shadow: false }));
    P.fortWall(root, [X, 0, -60], 70, 9);
    return { stage: [X, 0, 0], ground: "#b8a078", tick: (t) => bs.forEach((b) => b.tick(t)) };
  },
  pelabuhan: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#c9b48a", "#a8957a", 25); P.sea(root, [X, 0, -10], 340, 220);
    P.pier(root, [X + 6, 0, -10], 30, 5);
    P.sailShip(root, [X - 4, 0, -24], 0.05, 0.85);
    for (const [x, z, s] of [[-3, -4, 0.9], [-4.2, -4.5, 0.7], [4, -5, 1], [5, -3.6, 0.6]] as const) P.crate(root, [X + x, 0, z], s);
    P.home(root, [X - 14, 0, -4], "#d9c8a6", "#7a5a3a", 8, 6, 4, 0.4); P.home(root, [X + 15, 0, -3], "#e0cfae", "#9c4a36", 7, 6, 3.6, -0.4);
    P.boat(root, [X + 12, 0, -14], 0.3, 1);
    return { stage: [X, 0, 0], ground: "#c9b48a" };
  },
  candi: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#9cbf6a", "#7a9e50", 26); P.ring(root, [X, 0, 0], ["#5f8f4a", "#6f9f56"], 120, 12, 4, 26, 30);
    P.temple(root, [X, 0, -32], 1.2);
    root.add(mesh(new THREE.PlaneGeometry(3.4, 22), "#a8a092", [X, 0.02, -12], { rot: [-Math.PI / 2, 0, 0], shadow: false }));
    for (const [x, z, s, sd] of [[-12, -10, 1.1, 1], [12, -12, 1, 2], [-20, -26, 1.3, 3], [21, -28, 1.2, 4]] as const) roundTree(root, [X + x, 0, z], s, sd);
    for (const [x, z] of [[-3, -7], [3, -7]] as const) root.add(mesh(new THREE.BoxGeometry(1.2, 1.8, 1.2), "#8f8a7c", [X + x, 0.9, z]));
    return { stage: [X, 0, 0], up: 6, ground: "#9cbf6a" };
  },
  menara: (root, X) => {
    P.patch(root, [X, 0, 0], 199, "#a8a092", "#8f877a", 27); P.ring(root, [X, 0, 0], ["#6c7a5a", "#5f6f4f"], 110);
    P.fortWall(root, [X - 6, 0, -8], 40, 6);
    P.tower(root, [X + 7, 0, -9], 16);
    const ts = [[-3.5, -6], [3, -6.5]].map(([x, z]) => P.torchPost(root, [X + x, 0, z]));
    for (const [x, z, s, sd] of [[-30, -60, 1.4, 1], [26, -70, 1.6, 2]] as const) roundTree(root, [X + x, 0, z], s, sd, "#3f6f3a");
    return { stage: [X, 0, 0], up: 4, ground: "#a8a092", tick: (t) => ts.forEach((o) => o.tick(t)) };
  },
};


export const PLACE_IDS = Object.keys(B) as PlaceId[];
/** bangun hanya lokasi yang dipakai cerita; kembalikan peta lokasi */
export const buildPlaces = (root: THREE.Group, used: PlaceId[]) => {
  const out = new Map<PlaceId, Place>();
  for (const id of used) if (!out.has(id)) out.set(id, (B[id] ?? B["es-basis"])(root, out.size * 400));
  return out;
};
