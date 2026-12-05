# NEO AI STUDIO – Tahap 1

Kantor futuristik 3D (18 × 12 × 4 m) dengan React, TypeScript, Vite, Three.js, React Three Fiber dan Drei.

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # hasil statis di dist/
npm run preview    # menjalankan hasil build
```

## Aturan untuk tahap berikutnya
- Semua ukuran bangunan, zona, jalur jalan, dinding & pintu ada di `src/config/layout.ts`. Baca dari sana, jangan tulis angka manual.
- Furnitur/robot/karakter ditambahkan sebagai komponen baru di `src/components/` lalu dipasang di `src/components/scene/Scene.tsx`.
- Area `WALKWAYS` (koridor & lobby) harus tetap kosong.
