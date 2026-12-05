/** STEP 6: set ikon garis (24×24, stroke = currentColor) – ringan, tajam di semua layar. */
const P: Record<string, string> = {
  overview: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  workspace: 'M3 5h18v11H3zM8 20h8M12 16v4',
  control: 'M12 2l8.66 5v10L12 22l-8.66-5V7zM12 8v8M8.5 10l7 4M15.5 10l-7 4',
  gaming: 'M7 9h10a4 4 0 014 4v1a3 3 0 01-5.4 1.8L14.5 14h-5l-1.1 1.8A3 3 0 013 14v-1a4 4 0 014-4zM8 11v4M6 13h4M15.5 12.5h.01M17.5 14.5h.01',
  robot: 'M6 8h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2zM12 8V4M10 4h4M9 13h.01M15 13h.01M9.5 16h5M2 12v3M22 12v3',
  relax: 'M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5zM16 10h1.5a2.5 2.5 0 010 5H16M8 3v3M11 3v3M14 3v3',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z',
  soundOn: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13',
  soundOff: 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  rotL: 'M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.7L3 8M3 3v5h5',
  rotR: 'M21 12a9 9 0 11-9-9 9.7 9.7 0 016.7 2.7L21 8M21 3v5h-5',
  top: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  fullscreen: 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6',
  exitFullscreen: 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 18l-6-6 6-6',
  collapse: 'M11 17l-5-5 5-5M18 17l-5-5 5-5',
  expand: 'M13 17l5-5-5-5M6 17l5-5-5-5',
  power: 'M12 2v10M18.4 6.6a9 9 0 11-12.8 0',
  focus: 'M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5M12 9a3 3 0 100 6 3 3 0 000-6z',
}

export type IconName = keyof typeof P

export function Icon({ name, size = 20 }: { name: IconName | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  )
}

/** Logo NEO AI STUDIO (heksagon + inti). */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="neo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38e1ff" />
          <stop offset="1" stopColor="#a43cff" />
        </linearGradient>
      </defs>
      <path d="M16 2l12.1 7v14L16 30 3.9 23V9z" fill="none" stroke="url(#neo-g)" strokeWidth="2.2" />
      <path d="M16 9l6 3.5v7L16 23l-6-3.5v-7z" fill="url(#neo-g)" opacity="0.9" />
      <circle cx="16" cy="16" r="2.2" fill="#05060f" />
    </svg>
  )
}
