# NEO AI STUDIO

Kantor futuristik 3D (18 × 12 × 4 m) dengan React, TypeScript, Vite, Three.js, React Three Fiber dan Drei.

| Tahap | Isi |
|---|---|
| 1 | Struktur kantor & zona |
| 2 | Workstation & Main AI Control Desk |
| 3 | Gaming Lounge & Relaxing Corner |
| 4 | 5 robot original (NEXO, PIXI, VOLT, LUMI, ORBIT) |
| 5 | Lingkungan 3D interaktif |
| 6 | Dashboard UI & responsive mobile, adaptive graphics |
| 7 | AI Project Manager (proyek, departemen, AI, database) |
| 8 | AI Research Department (riset web nyata oleh Claude, sumber & verifikasi) |
| 9 | **AI Scriptwriting Department** (naskah terstruktur, estimasi VO, cek fakta, revisi) |

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:5173 (data Project Manager di browser)
npm run build      # hasil statis di dist/
npm run preview    # menjalankan hasil build
npm run server     # backend REST + menyajikan dist/ di http://localhost:8787
```

Self-hosting dengan backend sendiri:
```bash
VITE_PM_API_URL=/ npm run build    # aplikasi memakai API di origin yang sama
npm run server                     # database: data/pm-db.json (PM_DATA, PORT, PM_DIST bisa diubah)
```

## STEP 7 – AI Project Manager (`src/pm/`)

```
pm/
├── types.ts            model data: Project, Task, ResultDoc (versi/revisi), riwayat
├── catalog.ts          jenis konten, platform, durasi, status & progres
├── departments.ts      registri departemen (modular) + instruksi AI tiap departemen
├── pmStore.ts          state & aksi: buat/ubah/hapus, jalankan AI, revisi, setujui, completed
├── ai/
│   ├── types.ts        kontrak TextAIProvider (penyedia AI bisa diganti)
│   ├── claudeProvider  penyedia NYATA: Claude via akun pengguna (kapabilitas `sample`)
│   ├── integrations.ts kontrak MediaProvider: gambar, TTS, render video, unggah (BELUM TERHUBUNG)
│   ├── prompt.ts       prompt lengkap: data proyek + hasil departemen sebelumnya + catatan revisi
│   └── registry.ts     registri penyedia
├── storage/
│   ├── types.ts        kontrak ProjectRepository
│   ├── artifactDb.ts   database cloud artifact Claude (dipakai otomatis di claude.ai, privat)
│   ├── httpApi.ts      backend REST sendiri (server/pm-server.mjs)
│   └── localStore.ts   cadangan mode pengembangan (browser)
└── ui/                 dashboard, formulir, detail proyek, kartu tugas, riwayat, integrasi
```

- **Status proyek**: Pending → In Progress → Review → Approved → Completed (Completed ditetapkan pengguna setelah semua tugas Approved).
- **AI tidak disimulasikan.** Di luar claude.ai, Claude ditandai *Tidak tersedia* dan tombol AI nonaktif; hasil tetap bisa ditulis manual. Integrasi media ditandai *Belum terhubung*.
- **Menyambungkan API media**: buat objek `MediaProvider` (panggil API lewat server perantara, API key jangan di halaman) lalu `registerMediaProvider()`.
- **Menambah departemen**: tambah entri di `DEPARTMENTS` (`departments.ts`) dan id-nya di `DeptId` (`types.ts`).

## STEP 8 – AI Research Department (`src/pm/research/`)

```
research/
├── types.ts      ResearchRequest & ResearchResult (fakta/dugaan/legenda/opini, sumber, kronologi, sudut cerita)
├── catalog.ts    kategori: Sejarah Indonesia, Misteri & Legenda, Teknologi, Fakta Unik, Berita Terbaru
├── validate.ts   pengaman: buang sumber tanpa https, tandai klaim belum terverifikasi, peringatan otomatis
└── toText.ts     hasil riset → teks terstruktur untuk tugas Riset di Project Manager
ui/Research.tsx   tab "Riset": daftar, formulir, laporan lengkap, teruskan ke proyek, riset ulang
```

- **Mesin riset = Claude di percakapan dengan pencarian web sungguhan.** Claude di dalam aplikasi tidak punya internet, jadi aplikasi tidak pernah mengarang riset.
- Alur: buat permintaan di tab **Riset** → kirim perintah ke Claude (*"jalankan riset NEO"*) → Claude menulis hasil ke `research/<id>` mengikuti [`docs/RESEARCH_PROTOCOL.md`](docs/RESEARCH_PROTOCOL.md) → **Teruskan ke proyek** → setujui di tugas Riset → dipakai departemen **Naskah (Scriptwriting)**.
- Backend REST: `GET/PUT/DELETE /api/research[/:id]`.

## STEP 9 – AI Scriptwriting Department (`src/pm/script/`)

```
script/
├── types.ts      ScriptDoc: hook, adegan (+transisi), klimaks, penutup, CTA, fakta yang dipakai
├── catalog.ts    gaya (storytelling, sejarah, misteri, dokumenter, edukasi, teknologi, fakta unik),
│                 durasi (30 / 45 / 60–70 / 90 detik / lebih panjang), tempo voice-over
├── prompt.ts     prompt Claude: hasil Riset = satu-satunya sumber fakta, anggaran kata, format JSON, revisi per bagian
├── parse.ts      validasi jawaban Claude (tidak terstruktur → disimpan apa adanya + peringatan)
├── estimate.ts   estimasi durasi voice-over per bagian & total (kata/detik) vs target
├── factcheck.ts  cek otomatis: angka/tahun di luar Riset, legenda/dugaan/opini tanpa penanda
└── toText.ts     naskah → teks bertimestamp untuk Visual, Audio, Editing
ui/ScriptStudio.tsx   pengaturan, tampilan naskah 1–7, revisi per bagian, edit per bagian, versi, departemen berikutnya
```

- Aktif untuk Video Pendek, Video Panjang, Iklan, dan Podcast. Carousel & artikel tetap memakai format teks biasa.
- Setiap tulis/revisi/edit = versi baru (versi lama tetap tersimpan dan bisa dipulihkan).
- Naskah yang disetujui otomatis menjadi bahan Visual & Storyboard, Audio & Voice Over, Editing, dan Publikasi.

## Aturan untuk tahap berikutnya
- Semua ukuran bangunan, zona, jalur jalan, dinding & pintu ada di `src/config/layout.ts`. Baca dari sana, jangan tulis angka manual.
- Furnitur/robot/karakter ditambahkan sebagai komponen baru di `src/components/` lalu dipasang di `src/components/scene/Scene.tsx`.
- Area `WALKWAYS` (koridor & lobby) harus tetap kosong.
