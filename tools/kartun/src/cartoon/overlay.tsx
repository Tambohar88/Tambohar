// 2D overlay for the cartoon shorts: hook, punch tags, counters, series bug, outro and the sound bed.
import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Pop, Tag, Hook, Outro, CREAM, clamp } from "../shorts/Kit3D";
import { sans, mono } from "../VoxFrames";

export const FPS = 30;
/** narration starts at VO_AT s; word times are in the original mp3, the wav is atempo 1.07 */
export const VO_AT = 0.5;
export const T = (mp3: number) => VO_AT + mp3 / 1.07;

export type TagCue = { a: number; b: number; text: string; y?: number; bg?: string; color?: string; size?: number };
export type CountCue = { a: number; b: number; from: number; to: number; label: string; y?: number };
export const Overlay: React.FC<{ n: number; topic: string; hook: [string, string, number]; tags: TagCue[]; counts?: CountCue[]; outro: number }> = ({ n, topic, hook, tags, counts = [], outro }) => {
  const f = useCurrentFrame(), t = f / FPS;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 56, top: 70, fontFamily: mono, fontWeight: 700, fontSize: 26, letterSpacing: "0.16em", color: CREAM, background: "rgba(28,6,9,0.78)", padding: "8px 16px", borderRadius: 10 }}>KARTUN 3D · #{n} · {topic}</div>
      <Pop from={0.15} to={hook[2]} y={230} center><Hook a={hook[0]} b={hook[1]} bColor="#FFD23F" /></Pop>
      {tags.map((c, i) => <Pop key={i} from={c.a} to={c.b} y={c.y ?? 1470} center><Tag text={c.text} bg={c.bg ?? "#FFD23F"} color={c.color ?? "#1C0609"} size={c.size ?? 64} /></Pop>)}
      {counts.map((c, i) => {
        const k = interpolate(t, [c.a + 0.2, c.b - 0.5], [0, 1], clamp), v = Math.round(c.from + (c.to - c.from) * k * (2 - k));
        return <Pop key={"c" + i} from={c.a} to={c.b} y={c.y ?? 1420} center>
          <div style={{ background: "#1C0609", color: CREAM, fontFamily: sans, fontWeight: 900, borderRadius: 18, padding: "14px 30px", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
            <div style={{ fontSize: 96, color: "#FFD23F", fontVariantNumeric: "tabular-nums" }}>{v.toLocaleString("id-ID")}</div>
            <div style={{ fontSize: 34, letterSpacing: "0.12em" }}>{c.label}</div>
          </div>
        </Pop>;
      })}
      <Outro at={outro} />
    </AbsoluteFill>
  );
};

export const Sound: React.FC<{ vo: string; music: string; sfx: [number, string, number][]; musicVol?: number }> = ({ vo, music, sfx, musicVol = 0.2 }) => (
  <>
    <Audio src={staticFile(music)} volume={musicVol} />
    <Sequence from={Math.round(VO_AT * FPS)}><Audio src={staticFile(vo)} /></Sequence>
    {sfx.map(([tt, nm, v], i) => <Sequence key={i} from={Math.round(tt * FPS)} durationInFrames={75}><Audio src={staticFile(`sfx/${nm}.wav`)} volume={v} /></Sequence>)}
  </>
);
