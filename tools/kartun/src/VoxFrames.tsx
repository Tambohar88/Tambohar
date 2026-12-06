// Style frames · Gaya 1 · Vox-style editorial collage. Everything is drawn in code: paper, halftone, torn edges.
import React from 'react';
import {AbsoluteFill} from 'remotion';
// NEO: font lokal (@fontsource) – render tidak bergantung pada Google Fonts
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/archivo/700.css';
import '@fontsource/archivo/900.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';

export const serif = "'Playfair Display', serif";
export const sans = "'Archivo', sans-serif";
export const mono = "'JetBrains Mono', monospace";

export const PAPER = '#ECE3D1', INK = '#1B1714', RED = '#D7262C', YEL = '#F6D23A', GREY = '#8D857A';
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// a torn-paper outline around a w×h rectangle
export const torn = (w: number, h: number, seed: number, amp = 7, step = 14) => {
  const p: string[] = [];
  for (let x = 0; x <= w; x += step) p.push(`${x},${(rnd(seed + x) - 0.5) * amp}`);
  for (let y = 0; y <= h; y += step) p.push(`${w + (rnd(seed + 99 + y) - 0.5) * amp},${y}`);
  for (let x = w; x >= 0; x -= step) p.push(`${x},${h + (rnd(seed + 199 + x) - 0.5) * amp}`);
  for (let y = h; y >= 0; y -= step) p.push(`${(rnd(seed + 299 + y) - 0.5) * amp},${y}`);
  return p.join(' ');
};

// shared SVG defs: paper grain, halftone dots, a rough marker
export const Defs = () => (
  <svg width={0} height={0} style={{position: 'absolute'}}>
    <defs>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={3} seed={4} /><feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0.22 0" /></filter>
      <filter id="fibres"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves={4} seed={9} /><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.3  0 0 0 0.16 0" /></filter>
      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves={2} seed={3} /><feDisplacementMap in="SourceGraphic" scale={6} /></filter>
      <pattern id="dots" width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx={4.5} cy={4.5} r={1.7} fill="rgba(0,0,0,0.22)" /></pattern>
      <pattern id="dotsBig" width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx={7} cy={7} r={3.2} fill="rgba(0,0,0,0.18)" /></pattern>
    </defs>
  </svg>
);

// the desk: old newsprint with faint columns of type
const Paper: React.FC<{children: React.ReactNode; tint?: string; dark?: boolean}> = ({children, tint = PAPER, dark = false}) => (
  <AbsoluteFill style={{background: dark ? '#14161B' : tint, overflow: 'hidden'}}>
    <Defs />
    <svg width={1920} height={1080} style={{position: 'absolute'}}>
      {Array.from({length: 7}).map((_, c) => Array.from({length: 46}).map((__, r) => (
        <rect key={`${c}-${r}`} x={40 + c * 270} y={40 + r * 22} width={230 * (0.6 + rnd(c * 50 + r) * 0.4)} height={7} fill={dark ? 'rgba(255,255,255,0.035)' : 'rgba(60,50,40,0.06)'} />
      )))}
      <rect width={1920} height={1080} filter="url(#fibres)" opacity={dark ? 0.5 : 1} />
    </svg>
    {/* dark mode: one warm desk lamp over the middle of the board */}
    {dark && <AbsoluteFill style={{background: 'radial-gradient(ellipse 55% 60% at 48% 52%, rgba(255,214,150,0.16) 0%, rgba(255,214,150,0) 70%)'}} />}
    {children}
    <svg width={1920} height={1080} style={{position: 'absolute', pointerEvents: 'none'}}><rect width={1920} height={1080} filter="url(#grain)" opacity={dark ? 0.6 : 1} /></svg>
    <AbsoluteFill style={{background: dark ? 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)' : 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(40,25,10,0.28) 100%)'}} />
  </AbsoluteFill>
);

// a paper cut-out: torn edge, drop shadow, optional halftone
export const Cut: React.FC<{x: number; y: number; w: number; h: number; rot?: number; fill: string; seed?: number; dots?: boolean; children?: React.ReactNode}> = ({x, y, w, h, rot = 0, fill, seed = 1, dots, children}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `rotate(${rot}deg)`, filter: 'drop-shadow(6px 9px 0 rgba(30,20,10,0.22)) drop-shadow(0 2px 3px rgba(0,0,0,0.25))'}}>
    <svg width={w} height={h} style={{position: 'absolute', overflow: 'visible'}}>
      <polygon points={torn(w, h, seed)} fill={fill} />
      {dots && <polygon points={torn(w, h, seed)} fill="url(#dots)" />}
    </svg>
    <div style={{position: 'absolute', inset: 0}}>{children}</div>
  </div>
);
// masking-tape label
export const Tape: React.FC<{x: number; y: number; rot?: number; text: string; size?: number; bg?: string; color?: string}> = ({x, y, rot = -2, text, size = 30, bg = '#F3EBD9', color = INK}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: `rotate(${rot}deg)`, padding: '8px 18px', background: bg, color, fontFamily: mono, fontWeight: 700, fontSize: size, letterSpacing: '0.04em', boxShadow: '3px 5px 0 rgba(30,20,10,0.18)', opacity: 0.97, whiteSpace: 'nowrap'}}>{text}</div>
);
// hand-drawn marker loop
const Marker: React.FC<{cx: number; cy: number; rx: number; ry: number; color?: string; w?: number}> = ({cx, cy, rx, ry, color = RED, w = 9}) => (
  <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
    <path filter="url(#rough)" d={`M ${cx - rx * 0.9} ${cy - ry * 0.3} C ${cx - rx * 1.1} ${cy - ry * 1.2}, ${cx + rx * 1.15} ${cy - ry * 1.15}, ${cx + rx * 1.02} ${cy + ry * 0.1} S ${cx - rx * 0.6} ${cy + ry * 1.25}, ${cx - rx * 1.02} ${cy + ry * 0.05} S ${cx - rx * 0.2} ${cy - ry * 1.1}, ${cx + rx * 0.35} ${cy - ry * 0.95}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" opacity={0.92} />
  </svg>
);
// highlighter sweep behind words
export const Hi: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = YEL}) => (
  <span style={{background: `linear-gradient(transparent 38%, ${color} 38%, ${color} 88%, transparent 88%)`, padding: '0 6px'}}>{children}</span>
);

// ---------- V1 · Kenapa Rupiah punya banyak nol? ----------
export const Banknote: React.FC<{value?: string; words?: string; c1?: string; c2?: string; c3?: string; ink?: string}> = ({value = '100.000', words = 'SERATUS RIBU', c1 = '#E9A3A0', c2 = '#F2C7B8', c3 = '#D88C93', ink = '#5E1F2A'}) => (
  <svg width={760} height={360} viewBox="0 0 760 360" style={{position: 'absolute'}}>
    <defs>
      <linearGradient id={`note${value}`} x1={0} x2={1}><stop offset={0} stopColor={c1} /><stop offset={0.55} stopColor={c2} /><stop offset={1} stopColor={c3} /></linearGradient>
      <clipPath id="noteClip"><rect x={0} y={0} width={760} height={360} rx={10} /></clipPath>
    </defs>
    <rect width={760} height={360} rx={10} fill={`url(#note${value})`} />
    <g clipPath="url(#noteClip)" opacity={0.45}>
      {Array.from({length: 26}).map((_, i) => <path key={i} d={`M -20 ${30 + i * 13} C 160 ${i * 13 - 30}, 330 ${80 + i * 13}, 520 ${20 + i * 13} S 700 ${60 + i * 13}, 790 ${10 + i * 13}`} fill="none" stroke="#9E3D4A" strokeWidth={1.2} />)}
    </g>
    <circle cx={590} cy={180} r={118} fill="none" stroke="#9E3D4A" strokeWidth={3} opacity={0.6} />
    {Array.from({length: 36}).map((_, i) => { const a = (i / 36) * Math.PI * 2; return <line key={i} x1={590 + Math.cos(a) * 70} y1={180 + Math.sin(a) * 70} x2={590 + Math.cos(a) * 112} y2={180 + Math.sin(a) * 112} stroke="#9E3D4A" strokeWidth={2} opacity={0.5} />; })}
    <rect x={18} y={18} width={724} height={324} rx={6} fill="none" stroke="#7E2B37" strokeWidth={3} opacity={0.7} />
    <text x={46} y={110} fontFamily={serif} fontWeight={900} fontSize={60} fill={ink}>Rp</text>
    <text x={44} y={250} fontFamily={sans} fontWeight={900} fontSize={128} fill={ink} letterSpacing={-4}>{value}</text>
    <text x={48} y={308} fontFamily={mono} fontWeight={700} fontSize={22} fill={ink} opacity={0.8} letterSpacing={4}>{words}</text>
    <rect width={760} height={360} rx={10} fill="url(#dots)" />
  </svg>
);
export const V1 = () => (
  <Paper>
    <Cut x={70} y={56} w={700} h={124} rot={-2} fill={INK} seed={3}>
      <div style={{position: 'absolute', left: 34, top: 10, fontFamily: serif, fontWeight: 900, fontSize: 80, lineHeight: 1.2, color: PAPER, letterSpacing: '-0.02em', whiteSpace: 'nowrap'}}>Kenapa Rupiah</div>
    </Cut>
    <Cut x={110} y={200} w={760} h={168} rot={1.5} fill="#F7F1E4" seed={8}>
      <div style={{position: 'absolute', left: 30, top: 0, fontFamily: serif, fontWeight: 900, fontSize: 124, lineHeight: 1.25, color: RED, letterSpacing: '-0.03em', fontStyle: 'italic', whiteSpace: 'nowrap'}}>banyak nol?</div>
    </Cut>
    {/* the note, tilted, with its zeros flying out */}
    <div style={{position: 'absolute', left: 860, top: 250, transform: 'rotate(-7deg)', filter: 'drop-shadow(10px 14px 0 rgba(30,20,10,0.2))'}}><Banknote /></div>
    {[0, 1, 2].map(i => (
      <Cut key={i} x={1380 + i * 150} y={130 - i * 70} w={130} h={170} rot={8 + i * 9} fill={i === 1 ? YEL : '#F7F1E4'} seed={20 + i} dots>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: sans, fontWeight: 900, fontSize: 150, color: INK, lineHeight: 1}}>0</div>
      </Cut>
    ))}
    {[0, 1, 2].map(i => <div key={i} style={{position: 'absolute', left: 1330 + i * 150, top: 250 - i * 70, width: 90, height: 6, background: INK, opacity: 0.55, transform: 'rotate(-30deg)', borderRadius: 3}} />)}
    <Marker cx={1600} cy={140} rx={90} ry={110} />
    {/* the 1998 chart */}
    <Cut x={120} y={560} w={660} h={410} rot={-1.5} fill="#F7F1E4" seed={41}>
      <div style={{position: 'absolute', left: 30, top: 22, fontFamily: mono, fontWeight: 700, fontSize: 24, color: GREY, letterSpacing: '0.06em'}}>RUPIAH PER 1 DOLAR AS</div>
      <svg width={660} height={410} style={{position: 'absolute'}}>
        {[0, 1, 2, 3].map(i => <line key={i} x1={40} x2={620} y1={110 + i * 70} y2={110 + i * 70} stroke="#CFC5B2" strokeWidth={2} />)}
        <polyline points="40,330 140,326 240,320 300,300 330,240 360,180 390,120 420,150 460,190 520,220 620,230" fill="none" stroke={RED} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={390} cy={120} r={13} fill={RED} />
        <text x={40} y={380} fontFamily={mono} fontSize={22} fill={GREY}>1997</text>
        <text x={360} y={380} fontFamily={mono} fontSize={22} fill={GREY}>1998</text>
      </svg>
      <div style={{position: 'absolute', left: 420, top: 70, fontFamily: sans, fontWeight: 900, fontSize: 46, color: INK}}><Hi>Rp 16.000</Hi></div>
    </Cut>
    <Tape x={860} y={690} rot={2} text="1965 · Rp 1.000 lama → Rp 1 baru" size={32} />
    <Tape x={940} y={790} rot={-1.5} text="REDENOMINASI" size={30} bg={RED} color="#F7F1E4" />
    <Cut x={1560} y={700} w={310} h={260} rot={4} fill="#DCD2BF" seed={57} dots>
      <div style={{position: 'absolute', left: 26, top: 22, fontFamily: serif, fontWeight: 900, fontSize: 40, lineHeight: 1.05, color: INK}}>KRISIS<br />MONETER</div>
      <div style={{position: 'absolute', left: 26, top: 130, right: 26}}>{[0, 1, 2, 3, 4].map(i => <div key={i} style={{height: 8, background: 'rgba(30,25,20,0.25)', marginBottom: 12, width: `${70 + rnd(i) * 30}%`}} />)}</div>
    </Cut>
  </Paper>
);

// ---------- V2 · Jakarta tenggelam? ----------
// dark = the "night desk" variant: charcoal board, one warm lamp, cream cut-outs that catch the light
export const V2: React.FC<{dark?: boolean}> = ({dark = true}) => (
  <Paper dark={dark}>
    <Cut x={70} y={60} w={720} h={150} rot={-1.5} fill={dark ? '#EFE6D3' : INK} seed={5}>
      <div style={{position: 'absolute', left: 34, top: 2, fontFamily: serif, fontWeight: 900, fontSize: 116, lineHeight: 1.2, color: dark ? INK : PAPER, letterSpacing: '-0.02em'}}>JAKARTA</div>
    </Cut>
    <div style={{position: 'absolute', left: 520, top: 200, transform: 'rotate(-8deg)', border: `8px solid ${dark ? '#FF4B43' : RED}`, padding: '6px 26px', color: dark ? '#FF4B43' : RED, fontFamily: sans, fontWeight: 900, fontSize: 92, letterSpacing: '0.02em', opacity: 0.95, mixBlendMode: dark ? 'normal' : 'multiply', textShadow: dark ? '0 0 30px rgba(255,75,67,0.35)' : undefined}}>TENGGELAM?</div>
    {/* cross-section card */}
    <Cut x={90} y={350} w={1180} h={640} rot={0.8} fill="#F7F1E4" seed={12}>
      <svg width={1180} height={640} style={{position: 'absolute'}}>
        <rect x={30} y={30} width={1120} height={170} fill="#CFE0E3" />
        {/* city on the left, ground sagging under it */}
        {[[60, 120], [130, 160], [210, 100], [280, 190], [370, 140], [450, 175], [540, 115]].map(([x, h], i) => (
          <g key={i}><rect x={x} y={230 - h} width={60} height={h + 34 * Math.sin(Math.PI * (x + 30) / 640)} fill="#4A4540" /><rect x={x} y={230 - h} width={60} height={h + 34 * Math.sin(Math.PI * (x + 30) / 640)} fill="url(#dots)" />
            {Array.from({length: Math.floor(h / 26)}).map((_, k) => <rect key={k} x={x + 12} y={240 - h + k * 26} width={36} height={8} fill="#E8DFC9" opacity={0.6} />)}</g>
        ))}
        <path d="M 30 230 Q 330 290 640 240 L 760 222 L 1150 222 L 1150 610 L 30 610 Z" fill="#B58A5A" />
        <path d="M 30 300 Q 330 360 640 310 L 1150 300 L 1150 610 L 30 610 Z" fill="#8F6A45" />
        <path d="M 30 420 Q 330 470 640 430 L 1150 420 L 1150 610 L 30 610 Z" fill="#3E7FA0" opacity={0.85} />
        <path d="M 30 420 Q 330 470 640 430 L 1150 420 L 1150 610 L 30 610 Z" fill="url(#dotsBig)" />
        {/* the sea, its level line above the sunk ground */}
        <path d="M 760 200 L 1150 200 L 1150 300 L 760 300 Z" fill="#2E6F95" />
        <line x1={30} x2={1150} y1={200} y2={200} stroke={RED} strokeWidth={4} strokeDasharray="16 10" />
        {/* wells pulling water up */}
        {[180, 400].map(x => <g key={x}><rect x={x} y={232} width={10} height={200} fill="#2B2724" /><path d={`M ${x + 5} 400 L ${x + 5} 260`} stroke="#5FB3D6" strokeWidth={6} markerEnd="" /><polygon points={`${x - 10},270 ${x + 20},270 ${x + 5},244`} fill="#5FB3D6" /></g>)}
        <text x={40} y={470} fontFamily={mono} fontWeight={700} fontSize={22} fill="#F7F1E4">AIR TANAH</text>
        <text x={40} y={350} fontFamily={mono} fontWeight={700} fontSize={22} fill="#F7F1E4">LEMPUNG</text>
      </svg>
      <div style={{position: 'absolute', left: 780, top: 140, fontFamily: mono, fontWeight: 700, fontSize: 22, color: RED}}>PERMUKAAN LAUT</div>
    </Cut>
    {/* ruler sinking */}
    <Cut x={1340} y={240} w={110} h={720} rot={6} fill={YEL} seed={31}>
      <svg width={110} height={720} style={{position: 'absolute'}}>{Array.from({length: 36}).map((_, i) => <line key={i} x1={0} x2={i % 5 ? 34 : 64} y1={20 + i * 19} y2={20 + i * 19} stroke={INK} strokeWidth={3} />)}</svg>
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 300, background: 'rgba(46,111,149,0.75)'}} />
    </Cut>
    <Tape x={1480} y={420} rot={-3} text="TANAH TURUN" size={34} bg={RED} color="#F7F1E4" />
    <Tape x={1500} y={510} rot={2} text="tiap tahun" size={30} />
    {/* small map: pin moves to Kalimantan */}
    <Cut x={1500} y={640} w={360} h={330} rot={-3} fill="#DCD2BF" seed={77}>
      <svg width={360} height={330} style={{position: 'absolute'}}>
        <path d="M 40 250 Q 120 230 210 255 Q 280 262 330 250 L 330 270 Q 230 285 120 275 Q 70 272 40 268 Z" fill="#8FA36A" />
        <path d="M 150 60 Q 230 40 280 90 Q 300 160 250 190 Q 190 200 160 160 Q 130 110 150 60 Z" fill="#8FA36A" />
        <circle cx={95} cy={252} r={11} fill={RED} />
        <path d="M 100 240 Q 140 170 215 140" fill="none" stroke={RED} strokeWidth={5} strokeDasharray="10 8" />
        <circle cx={218} cy={138} r={11} fill={INK} />
        <text x={60} y={310} fontFamily={mono} fontWeight={700} fontSize={20} fill={INK}>JAKARTA</text>
        <text x={190} y={120} fontFamily={mono} fontWeight={700} fontSize={20} fill={INK}>IKN</text>
      </svg>
    </Cut>
  </Paper>
);

// ---------- V3 · Satu kapal bikin dunia macet ----------
export const Ship: React.FC = () => (
  <svg width={900} height={230} viewBox="0 0 900 230" style={{position: 'absolute'}}>
    <path d="M 20 120 L 860 120 L 820 200 L 70 200 Z" fill="#2C3A4B" />
    <path d="M 20 120 L 860 120 L 852 136 L 28 136 Z" fill="#B23A30" />
    {Array.from({length: 22}).map((_, c) => Array.from({length: 4}).map((__, r) => (
      <rect key={`${c}-${r}`} x={90 + c * 30} y={116 - (r + 1) * 22} width={28} height={20} fill={['#2F7DB5', '#D9762B', '#C8C2B4', '#3E8E6A', '#B23A30'][Math.floor(rnd(c * 7 + r) * 5)]} />
    )))}
    <rect x={740} y={20} width={70} height={100} fill="#E8E2D4" /><rect x={750} y={34} width={50} height={14} fill="#2C3A4B" />
    <rect width={900} height={230} fill="url(#dots)" />
  </svg>
);
export const V3 = () => (
  <Paper>
    {/* map of the canal, as a big torn sheet */}
    <Cut x={-30} y={300} w={1990} h={560} rot={-1} fill="#E4CF9C" seed={61} dots>
      <svg width={1990} height={560} style={{position: 'absolute'}}>
        <path d="M 0 300 C 400 280 700 320 1000 290 S 1600 260 1990 300 L 1990 360 C 1600 320 1300 350 1000 350 S 400 340 0 360 Z" fill="#3D7FA6" />
        {Array.from({length: 40}).map((_, i) => <line key={i} x1={i * 52} y1={0} x2={i * 52 + 40} y2={560} stroke="rgba(120,90,40,0.12)" strokeWidth={2} />)}
      </svg>
    </Cut>
    <div style={{position: 'absolute', left: 600, top: 470, transform: 'rotate(-13deg)', filter: 'drop-shadow(10px 14px 0 rgba(30,20,10,0.25))'}}><Ship /></div>
    {/* queue of ships */}
    {Array.from({length: 9}).map((_, i) => (
      <div key={i} style={{position: 'absolute', left: 1580 + (i % 3) * 100, top: 610 + Math.floor(i / 3) * 52, width: 82, height: 26, background: '#2C3A4B', clipPath: 'polygon(0 0,100% 0,88% 100%,8% 100%)', boxShadow: '0 4px 0 rgba(0,0,0,0.2)'}} />
    ))}
    <Marker cx={1010} cy={555} rx={300} ry={120} />
    <Cut x={70} y={50} w={640} h={128} rot={-2} fill={INK} seed={9}>
      <div style={{position: 'absolute', left: 34, top: 4, fontFamily: serif, fontWeight: 900, fontSize: 96, lineHeight: 1.2, color: PAPER, whiteSpace: 'nowrap'}}>Satu kapal</div>
    </Cut>
    <Cut x={120} y={196} w={820} h={150} rot={1.2} fill="#F7F1E4" seed={15}>
      <div style={{position: 'absolute', left: 28, top: 0, fontFamily: serif, fontWeight: 900, fontSize: 108, lineHeight: 1.25, color: RED, fontStyle: 'italic', whiteSpace: 'nowrap'}}>dunia macet.</div>
    </Cut>
    <div style={{position: 'absolute', left: 1380, top: 80, transform: 'rotate(7deg)', border: `7px solid ${RED}`, borderRadius: 10, padding: '10px 26px', color: RED, fontFamily: mono, fontWeight: 700, fontSize: 46, mixBlendMode: 'multiply'}}>MARET 2021</div>
    <Tape x={1520} y={880} rot={-2} text="KAPAL ANTRE: 369" size={34} />
    <Cut x={110} y={870} w={640} h={150} rot={-1.5} fill="#F7F1E4" seed={88}>
      <div style={{position: 'absolute', left: 30, top: 18, fontFamily: mono, fontWeight: 700, fontSize: 22, color: GREY}}>PERDAGANGAN TERTAHAN / HARI</div>
      <div style={{position: 'absolute', left: 30, top: 52, fontFamily: sans, fontWeight: 900, fontSize: 64, color: INK}}><Hi>US$ 9,6 miliar</Hi></div>
    </Cut>
    <Tape x={900} y={260} rot={3} text="TERUSAN SUEZ" size={30} bg={YEL} />
  </Paper>
);
