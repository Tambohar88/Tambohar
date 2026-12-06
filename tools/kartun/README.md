# NEO · mesin Kartun 3D

- Engine kartun 3D (`src/cartoon`, `src/shorts`, `src/VoxFrames.tsx`, `public/sfx`) berasal dari template skill **kartun-3d** di akun Claude pengguna.
- Font di NEO dimuat secara lokal (@fontsource).
- `src/neo/` adalah bagian khusus NEO:
  - `places.ts` dan `props.ts`: 13 lokasi 3D orisinal.
  - `tokoh.ts`: tokoh khas NEO (blangkon batik, syal bergaris).
  - `NeoStory.tsx`: kamera, label, subtitle karaoke.
  - `types.ts`: bentuk data cerita.

Render dijalankan oleh `tools/production/kartun.py`, lewat `render.py`/`hemat.py`.

Uji cepat:

```
npm ci
npx remotion still src/index.tsx NEO out.jpg --frame=60 --gl=angle
```
