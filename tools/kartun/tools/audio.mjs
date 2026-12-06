// Sound effects and music beds, synthesised from scratch (no samples, nothing licensed).
// usage: node tools/audio.mjs sfx                 -> public/sfx/*.wav
//        node tools/audio.mjs music <mood> <sec> <out.wav>   mood: vox | cartoon | ambient
import fs from 'node:fs';
const SR = 44100, TAU = Math.PI * 2;
let seed = 11; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function writeWav(path, L, R = L) {
  const N = L.length, buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let k = 0; k < N; k++) { buf.writeInt16LE(Math.round(Math.tanh(L[k]) * 30000), 44 + k * 4); buf.writeInt16LE(Math.round(Math.tanh(R[k]) * 30000), 46 + k * 4); }
  fs.writeFileSync(path, buf);
}
const make = (sec, fn) => { const N = Math.floor(sec * SR), a = new Float32Array(N); for (let k = 0; k < N; k++) a[k] = fn(k / SR, k); return a; };

// ---------- sound effects ----------
const SFX = {
  pop: make(0.18, x => Math.sin(TAU * (520 + 900 * Math.exp(-x * 40)) * x) * Math.exp(-x * 26) * 0.7),
  whoosh: (() => { let lp = 0, bp = 0; return make(0.6, x => { const n = noise(); const c = 0.02 + 0.25 * Math.sin(Math.PI * x / 0.6); lp += (n - lp) * c; bp += (lp - bp) * 0.5; return (lp - bp) * Math.sin(Math.PI * x / 0.6) * 1.6; }); })(),
  stamp: (() => { let lp = 0; return make(0.45, x => { lp += (noise() - lp) * 0.3; return (Math.sin(TAU * (90 + 60 * Math.exp(-x * 30)) * x) * Math.exp(-x * 14) * 0.9 + lp * Math.exp(-x * 30) * 0.8); }); })(),
  ding: make(1.4, x => (Math.sin(TAU * 1318 * x) + 0.5 * Math.sin(TAU * 2637 * x) * Math.exp(-x * 6) + 0.25 * Math.sin(TAU * 3950 * x) * Math.exp(-x * 9)) * Math.exp(-x * 3.2) * Math.min(1, x / 0.003) * 0.35),
  tick: make(0.05, x => noise() * Math.exp(-x * 160) * 0.6 + Math.sin(TAU * 2400 * x) * Math.exp(-x * 120) * 0.3),
  paper: (() => { let lp = 0; return make(0.35, x => { lp += (noise() - lp) * 0.6; return (noise() - lp) * Math.sin(Math.PI * x / 0.35) * 0.5 * (0.6 + 0.4 * Math.sin(TAU * 31 * x)); }); })(),
  snip: make(0.16, x => (noise() * Math.exp(-x * 90) * 0.7 + Math.sin(TAU * 3200 * x) * Math.exp(-x * 60) * 0.25)),
  boing: make(0.5, x => Math.sin(TAU * (180 + 140 * Math.sin(TAU * 9 * x) * Math.exp(-x * 5)) * x) * Math.exp(-x * 5) * 0.6),
  gulp: make(0.3, x => Math.sin(TAU * (300 - 200 * x / 0.3) * x) * Math.sin(Math.PI * x / 0.3) * 0.6),
  rise: make(1.2, x => (Math.sin(TAU * (200 + 500 * x) * x) * 0.25 + Math.sin(TAU * (300 + 750 * x) * x) * 0.15) * Math.min(1, x / 0.6) * Math.exp(-Math.max(0, x - 1.0) * 20)),
  rattle: (() => { let lp = 0; return make(1.6, x => { const ph = (x * 11) % 1; lp += (noise() - lp) * 0.5; return (lp * Math.exp(-ph * 22) * 1.1 + Math.sin(TAU * (70 + 50 * Math.exp(-ph * 40)) * x) * Math.exp(-ph * 18) * 0.5) * Math.min(1, (1.6 - x) / 0.1); }); })(),
  zap: make(0.7, x => (Math.sign(Math.sin(TAU * (120 + 40 * Math.sin(TAU * 37 * x)) * x)) * 0.25 + noise() * 0.25 * (Math.sin(TAU * 13 * x) > 0 ? 1 : 0.2)) * Math.exp(-x * 3.5)),
  flutter: make(0.9, x => noise() * 0.35 * Math.pow(Math.abs(Math.sin(TAU * 14 * x)), 3) * Math.sin(Math.PI * x / 0.9)),
  thump: make(0.25, x => Math.sin(TAU * (60 + 80 * Math.exp(-x * 35)) * x) * Math.exp(-x * 16) * 0.9),
  squawk: make(0.45, x => Math.tanh(Math.sin(TAU * (520 + 260 * Math.sin(TAU * 6 * x)) * x) * 3) * Math.sin(Math.PI * x / 0.45) * 0.3),
  swell: (() => { let lp = 0; return make(2.5, x => { lp += (noise() - lp) * 0.04; return (lp * 2 + Math.sin(TAU * 110 * x) * 0.2 + Math.sin(TAU * 165 * x) * 0.12) * Math.sin(Math.PI * x / 2.5) * 0.6; }); })(),
};

// ---------- music beds ----------
function music(mood, DUR) {
  const N = Math.floor(DUR * SR), L = new Float32Array(N), R = new Float32Array(N);
  const add = (i, v, pan = 0) => { if (i >= 0 && i < N) { L[i] += v * (1 - pan); R[i] += v * (1 + pan); } };
  const BPM = mood === 'cartoon' ? 112 : mood === 'vox' ? 92 : 70, BEAT = 60 / BPM, BAR = BEAT * 4;
  const prog = mood === 'ambient' ? [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61]]
    : mood === 'cartoon' ? [[48, 52, 55, 60], [53, 57, 60, 65], [55, 59, 62, 67], [48, 52, 55, 60]]
      : [[45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 58], [40, 47, 52, 55]];
  const pad = (t0, dur, notes, amp) => { const s = Math.floor(t0 * SR); for (const m of notes) for (const det of [-0.08, 0.08]) { const f = mtof(m + det); let lp = 0; for (let k = 0; k < dur * SR; k++) { const x = k / SR, env = Math.min(1, x / 0.4) * Math.min(1, (dur - x) / 0.4); const tri = 2 * Math.abs(2 * ((f * x) % 1) - 1) - 1; lp += (tri - lp) * 0.07; add(s + k, lp * env * amp, det); } } };
  const bass = (t0, dur, m, amp) => { const s = Math.floor(t0 * SR), f = mtof(m - 12); for (let k = 0; k < dur * SR; k++) { const x = k / SR; add(s + k, Math.tanh(Math.sin(TAU * f * x) * 1.5) * Math.exp(-x * 2) * Math.min(1, x / 0.01) * amp); } };
  const kick = (t, a) => { const s = Math.floor(t * SR); let ph = 0; for (let k = 0; k < SR * 0.35; k++) { const x = k / SR; ph += TAU * (45 + 90 * Math.exp(-x * 30)) / SR; add(s + k, Math.sin(ph) * Math.exp(-x * 8) * a); } };
  const hat = (t, a) => { const s = Math.floor(t * SR); let p = 0; for (let k = 0; k < SR * 0.05; k++) { const n = noise(); add(s + k, (n - p) * Math.exp(-k / SR * 80) * a, 0.3); p = n; } };
  const snare = (t, a) => { const s = Math.floor(t * SR); let lp = 0; for (let k = 0; k < SR * 0.25; k++) { const x = k / SR; lp += (noise() - lp) * 0.4; add(s + k, (lp * Math.exp(-x * 18) + Math.sin(TAU * 200 * x) * 0.3 * Math.exp(-x * 30)) * a); } };
  const pluck = (t, m, a) => { const s = Math.floor(t * SR), f = mtof(m); for (let k = 0; k < SR * 0.5; k++) { const x = k / SR; add(s + k, (Math.sin(TAU * f * x) + 0.3 * Math.sin(TAU * 2 * f * x) * Math.exp(-x * 20)) * Math.exp(-x * 8) * a, 0.2); } };
  for (let b = 0; b * BAR < DUR; b++) {
    const t = b * BAR, ch = prog[b % 4];
    pad(t, BAR, ch, mood === 'ambient' ? 0.06 : 0.035);
    if (mood !== 'ambient') { bass(t, BEAT * 1.8, ch[0], 0.25); bass(t + BEAT * 2, BEAT * 1.8, ch[0], 0.22); }
    else bass(t, BAR, ch[0], 0.12);
  }
  for (let q = 0; q * BEAT / 2 < DUR; q++) {
    const t = q * BEAT / 2 + (q % 2 && mood === 'vox' ? 0.05 : 0), beat = Math.floor(q / 2) % 4, on = q % 2 === 0;
    if (mood === 'ambient') { if (on && beat === 0) kick(t, 0.25); continue; }
    hat(t, on ? 0.07 : 0.045);
    if (on && (beat === 0 || beat === 2)) kick(t, 0.6);
    if (on && (beat === 1 || beat === 3)) snare(t, mood === 'cartoon' ? 0.3 : 0.22);
    if (mood === 'cartoon' && !on && beat === 3) pluck(t, prog[Math.floor(q / 8) % 4][3] + 12, 0.09);
  }
  if (mood === 'ambient') for (let k = 0; k * 1.5 < DUR; k++) pluck(k * 1.5 + 0.75, [74, 77, 81, 79][k % 4], 0.05);
  const fade = 1.5; for (let k = 0; k < N; k++) { const x = k / SR, g = Math.min(1, x / 0.3, (DUR - x) / fade); L[k] *= g; R[k] *= g; }
  return [L, R];
}

// ---------- 1950s newsreel march: brass-ish square lead, oom-pah tuba, snare, then band-limited + crackle ----------
function newsreel(DUR, key = 0) {
  const N = Math.floor(DUR * SR), L = new Float32Array(N);
  const add = (i, v) => { if (i >= 0 && i < N) L[i] += v; };
  const BPM = 116, BEAT = 60 / BPM;
  const chords = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55], [45, 48, 52], [53, 57, 60], [55, 59, 62], [48, 52, 55]].map(c => c.map(m => m + key));
  const tune = [67, 67, 69, 67, 72, 71, 69, 67, 65, 65, 67, 65, 69, 67, 65, 64, 64, 64, 65, 64, 67, 65, 64, 62, 62, 64, 65, 67, 71, 74, 72, 72].map(m => m + key);
  const note = (t0, dur, m, amp, kind) => { const s = Math.floor(t0 * SR), f = mtof(m); for (let k = 0; k < dur * SR; k++) { const x = k / SR, env = Math.min(1, x / 0.02) * Math.exp(-x * (kind === 'tuba' ? 4 : 2.2)) * Math.min(1, (dur - x) / 0.03); let v; if (kind === 'tuba') v = Math.tanh(Math.sin(TAU * f * x) * 2.2); else { const ph = (f * x) % 1, vib = 1 + 0.004 * Math.sin(TAU * 5.5 * x); v = (ph < 0.5 ? 1 : -1) * 0.6 + Math.sin(TAU * f * vib * x) * 0.4; } add(s + k, v * env * amp); } };
  const snare = (t, a) => { const s = Math.floor(t * SR); let lp = 0; for (let k = 0; k < SR * 0.18; k++) { const x = k / SR; lp += (noise() - lp) * 0.5; add(s + k, lp * Math.exp(-x * 22) * a); } };
  for (let b = 0; b * BEAT < DUR; b++) {
    const t = b * BEAT, bar = Math.floor(b / 4), ch = chords[bar % 8], beat = b % 4;
    note(t, BEAT * 0.9, (beat % 2 ? ch[2] : ch[0]) - 12, 0.32, 'tuba');
    if (beat % 2) for (const m of ch) note(t, BEAT * 0.5, m + 12, 0.05, 'brass');
    snare(t, beat % 2 ? 0.22 : 0.08); if (beat === 3) snare(t + BEAT / 2, 0.12);
    if (b % 2 === 0) { const m = tune[(b / 2) % tune.length]; note(t, BEAT * 1.9, m, 0.12, 'brass'); }
  }
  // old radio/optical-track tone: band-limit 250 Hz - 3.5 kHz, mild saturation, hiss + crackle
  let lp1 = 0, lp2 = 0, hp = 0, prev = 0;
  for (let k = 0; k < N; k++) {
    let v = L[k]; lp1 += (v - lp1) * 0.38; lp2 += (lp1 - lp2) * 0.38; v = lp2; hp = 0.965 * (hp + v - prev); prev = v; v = Math.tanh(hp * 1.4) * 0.8;
    v += noise() * 0.012; if (noise() > 0.9993) v += noise() * 0.35;
    const x = k / SR; v *= Math.min(1, x / 0.4, (DUR - x) / 1.2); L[k] = v;
  }
  return L;
}
SFX.projector = (() => { let lp = 0; return make(3.0, x => { const ph = (x * 24) % 1; lp += (noise() - lp) * 0.3; return (lp * Math.exp(-ph * 30) * 0.5 + noise() * 0.02) * Math.min(1, x / 0.2, (3 - x) / 0.2); }); })();
SFX.beep = make(0.5, x => (x < 0.22 ? Math.sin(TAU * 1000 * x) * 0.4 * Math.min(1, x / 0.01, (0.22 - x) / 0.01) : 0));
SFX.leader = make(0.25, x => Math.sin(TAU * 1000 * x) * 0.35 * Math.min(1, x / 0.005, (0.2 - x) / 0.005, 1) * (x < 0.2 ? 1 : 0));

const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === 'newsreel') { const L = newsreel(Number(a1), Number(a3 || 0)); writeWav(a2, L, L); console.log('newsreel', a1, 's ->', a2); }
if (cmd === 'sfx') { fs.mkdirSync('public/sfx', {recursive: true}); for (const [k, v] of Object.entries(SFX)) writeWav(`public/sfx/${k}.wav`, v); console.log('sfx:', Object.keys(SFX).join(' ')); }
if (cmd === 'music') { const [L, R] = music(a1, Number(a2)); writeWav(a3, L, R); console.log('music', a1, a2, 's ->', a3); }
