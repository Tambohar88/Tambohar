// Logo sederhana dari src/brand.ts: kotak membulat + huruf awal. Ganti VMark dengan SVG logo kamu sendiri kalau punya.
import React from 'react';
import {BRAND} from './channel';

export const MAROON = '#1C0609';   // background
export const MAROON2 = '#2A0A0F';  // panels
export const RED = '#E3262B';      // aksen
export const CREAM = '#F5EFE4';    // putih hangat
export const RED_TEXT = '#FF4A4E';

export const VMark: React.FC<{size: number; bg?: string; gap?: number}> = ({size, bg = MAROON}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{display: 'block'}}>
    <rect x="4" y="4" width="92" height="92" rx="22" fill={RED} />
    <text x="50" y="69" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight={900} fontSize="56" fill={CREAM}>{BRAND.initial}</text>
  </svg>
);

export const Wordmark: React.FC<{width: number; font: string; color?: string}> = ({width, font, color = CREAM}) => (
  <div style={{width, textAlign: 'center', fontFamily: font, color, lineHeight: 1, fontWeight: 900, fontSize: width * 0.12}}>{BRAND.name}</div>
);
