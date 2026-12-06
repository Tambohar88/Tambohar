// Finishing pass for a rendered video: audio to -14 LUFS (YouTube / Reels / TikTok loudness) with a two-pass
// loudnorm, video stream copied untouched. Needs ffmpeg on PATH.
// usage: node tools/finish.mjs out/V1.mp4 [out/V1_final.mp4]
import { execFileSync, spawnSync } from "node:child_process";

const [inp, outArg] = process.argv.slice(2);
if (!inp) { console.log("usage: node tools/finish.mjs <in.mp4> [out.mp4]"); process.exit(1); }
const out = outArg || inp.replace(/\.mp4$/i, "_final.mp4");
const LN = "I=-14:TP=-1.5:LRA=11";

// pass 1: measure
const r = spawnSync("ffmpeg", ["-hide_banner", "-i", inp, "-af", `loudnorm=${LN}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
const j = r.stderr.slice(r.stderr.lastIndexOf("{"), r.stderr.lastIndexOf("}") + 1);
if (!j) { console.error("ffmpeg measurement failed:\n" + r.stderr.slice(-800)); process.exit(1); }
const m = JSON.parse(j);
console.log(`before: ${m.input_i} LUFS, peak ${m.input_tp} dBTP`);

// pass 2: apply with the measured values
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", inp, "-c:v", "copy",
  "-af", `loudnorm=${LN}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
  "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], { stdio: "inherit" });

// check: no frozen stretch longer than 2 s (a sign of a broken scene)
const fz = spawnSync("ffmpeg", ["-hide_banner", "-i", out, "-vf", "freezedetect=n=0.001:d=2", "-map", "0:v:0", "-f", "null", "-"], { encoding: "utf8" });
const freezes = [...fz.stderr.matchAll(/freeze_start: ([\d.]+)/g)].map((x) => x[1]);
console.log("done:", out, freezes.length ? `· WARNING frozen picture at ${freezes.join(", ")} s` : "· no frozen stretches");
