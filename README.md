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
| 9 | AI Scriptwriting Department (naskah terstruktur, estimasi VO, cek fakta, revisi) |
| 10 | **AI Visual Production Department** (storyboard, prompt gambar & video, konsistensi karakter) |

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

## STEP 10 – AI Visual Production Department (`src/pm/visual/`)

```
visual/
├── types.ts     Storyboard: panduan visual, lembar karakter, latar, adegan (visual, prompt gambar/animasi, kamera, cahaya, transisi, klip)
├── catalog.ts   gaya visual, rasio (default dari platform), panjang klip, daftar gerakan kamera & transisi
├── scenes.ts    pembagian naskah → adegan + durasi (dari estimasi voice-over) + jumlah klip
├── prompt.ts    prompt Claude (narasi & durasi dikunci, revisi per adegan / karakter)
├── parse.ts     validasi jawaban Claude → storyboard dengan jumlah adegan = naskah
├── compose.ts   prompt final: deskripsi karakter disisipkan identik ke setiap prompt (konsistensi)
├── check.ts     cek kelengkapan & konsistensi (karakter/latar tak dikenal, field kosong)
├── formats.ts   ekspor: Google Flow, Gambar→Video (Runway/Kling/Luma/Pika…), generator gambar (--ar), JSON, CSV
└── toText.ts    storyboard → teks untuk Editing & Publikasi
ui/VisualStudio.tsx
```

- Tidak ada gambar/video yang dibuat aplikasi: generator gambar & video ditandai **Belum terhubung**; prompt disalin ke Google Flow atau platform lain.
- Semua storyboard & prompt disimpan per versi di hasil proyek (`projects/<id>/results/visual`).

## STEP 11 – AI Audio & Video Production Studio (`src/pm/production/`)

```
production/
├── types.ts     pengaturan suara, adegan video, rencana edit, pekerjaan produksi, hasil (file aset)
├── catalog.ts   suara pria/wanita, kecepatan 0,7–1,5, nada, intonasi, musik, transisi, format 9:16/16:9, 1080p/720p
├── build.ts     VO dari naskah (narasi tidak diubah), adegan dari storyboard/naskah, linimasa, pengaman hasil
└── media.ts     unggah klip (aset artifact), unduh (MP4, MP3 dari ZIP, ZIP), pratinjau suara perangkat & musik
ui/AudioStudio.tsx · ui/VideoStudio.tsx · ui/PlanPreview.tsx · ui/Production.tsx (tab Produksi) · ui/ProdShared.tsx
tools/production/render.py   worker: TTS eSpeak NG + MBROLA id1, musik orisinal, ffmpeg (xfade, subtitle libass, H.264/AAC)
tools/production/result.py   manifest + id aset → objek result
docs/PRODUCTION_PROTOCOL.md  prosedur Claude di chat
```

- **Render nyata, bukan di halaman**: aplikasi menaruh pekerjaan di `production/<id>`; Claude di chat merender di container cloud,
  mengunggah file ke penyimpanan artifact, lalu menulis hasil. Aplikasi hanya menampilkan aset yang benar-benar ada (id 32 heks).
- **Audio**: TTS bahasa Indonesia, suara pria/wanita, kecepatan, nada, intonasi; pratinjau suara perangkat/Claude (ditandai bukan file akhir);
  unduh MP3 (diekstrak dari paket) dan ZIP (MP3 + WAV + SRT).
- **Video**: urutan adegan, durasi, transisi, subtitle, klip/gambar unggahan per adegan (kartu teks bila kosong), musik latar orisinal
  dengan ducking, pratinjau di browser; ekspor MP4 1080p 9:16 dan/atau 16:9.
- **Penyimpanan**: file di penyimpanan artifact (`/_blob/<id>`), daftar di database cloud → tab **Produksi** bisa dibuka dari iPhone.

## Aturan untuk tahap berikutnya
- Semua ukuran bangunan, zona, jalur jalan, dinding & pintu ada di `src/config/layout.ts`. Baca dari sana, jangan tulis angka manual.
- Furnitur/robot/karakter ditambahkan sebagai komponen baru di `src/components/` lalu dipasang di `src/components/scene/Scene.tsx`.
- Area `WALKWAYS` (koridor & lobby) harus tetap kosong.
