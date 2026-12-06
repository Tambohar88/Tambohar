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

## STEP 12 – Social Media Management & Approval System (`src/pm/social/`)

```
social/
├── types.ts     paket media sosial, posting (status, log persetujuan, sidik isi), akun tujuan (tanpa password/token)
├── catalog.ts   YouTube / Instagram / TikTok, batas resmi, kategori YouTube, status, panduan OAuth resmi
├── pack.ts      prompt Claude, validasi paket, pemeriksaan batas, isi posting dari paket, sidik isi (postHash)
├── publish.ts   registry penerbit OAuth + publishBlocker (syarat wajib sebelum unggah)
└── videos.ts    pilihan video MP4 hasil render nyata (Pustaka Produksi)
ui/SocialStudio.tsx (tugas Publikasi) · ui/Publishing.tsx (tab Publikasi: Persetujuan, Kalender, Akun & API)
```

- **Paket konten** (tugas Publikasi, proyek YouTube/Shorts/Instagram/TikTok): 3 judul YouTube, deskripsi, tag, kategori resmi YouTube,
  caption Instagram & TikTok, hashtag, 3 ide thumbnail (+ prompt gambar), kategori konten, saran jadwal. Revisi per bagian, edit manual, versi.
- **Persetujuan wajib**: “Siapkan publikasi” membuat posting berstatus *Menunggu persetujuan* (akun tujuan, video, jadwal, privasi).
  Pratinjau gaya ponsel → **APPROVE / REVISE / CANCEL**; semua tindakan dicatat. Mengubah isi/akun/video/jadwal setelah APPROVE
  menggugurkan persetujuan (sidik isi).
- **Unggah hanya lewat API resmi + OAuth** (YouTube Data API `videos.insert`, Instagram API Meta Content Publishing, TikTok Content Posting API)
  melalui server perantara yang menyimpan token. Belum ada penyambung terpasang → **NOT CONNECTED**, unggah ditahan & dicatat, tanpa hasil palsu.
  Jalur manual: unduh video + salin teks → unggah di aplikasi → tempel tautan https → status *Diunggah manual*.
- **Kalender konten** bulanan (ketuk tanggal), **Akun & API**: handle tujuan + panduan menghubungkan; tidak ada kolom password.
- Penyimpanan: `posts/<id>`, `accounts/<platform>` di database cloud; backend REST: `/api/posts`, `/api/accounts` (menolak field password/token).

## Aturan untuk tahap berikutnya
- Semua ukuran bangunan, zona, jalur jalan, dinding & pintu ada di `src/config/layout.ts`. Baca dari sana, jangan tulis angka manual.
- Furnitur/robot/karakter ditambahkan sebagai komponen baru di `src/components/` lalu dipasang di `src/components/scene/Scene.tsx`.
- Area `WALKWAYS` (koridor & lobby) harus tetap kosong.

## Robot bekerja di kantor (`src/pm/robotWork.ts`)
- Status robot 3D diturunkan dari pekerjaan nyata Project Manager: AI berjalan → robot departemen **bekerja**
  (label tugas, cincin lantai berdenyut, cincin & kepingan data); antrean untuk Claude / posting menunggu APPROVE → **menunggu** (oranye).
- Robot yang bekerja **berjalan lewat koridor ke meja kerjanya** (`WORK_SPOTS` di `config/robots.ts`): LUMI → WS-01, PIXI → WS-02,
  ORBIT → WS-03, NEXO & VOLT → Main AI Control Desk; selesai → kembali ke area robot (`components/robots/travel.tsx`).
- Panel "robot bekerja" di kantor (ketuk → kamera menuju robot, **Buka** → proyeknya) dan tombol **Lihat di kantor** di Project Manager;
  pekerjaan AI tetap berjalan saat panel ditutup.

## Mode Hemat Token

Saklar **Hemat token** (bawaan AKTIF) ada di Studio Audio/Video, Pustaka Produksi, dan Riset.
Saat aktif, perintah yang disalin ke chat Claude memakai alur singkat [`docs/HEMAT_TOKEN.md`](docs/HEMAT_TOKEN.md):

- `tools/production/hemat.py render job.json media`: memasang mesin suara bila perlu, merender, lalu mencetak **satu baris** daftar file. Log masuk ke `render.log`, tidak ke chat.
- Dokumen job diambil dengan `db_get … as_file:true`, sehingga isinya tidak masuk percakapan.
- Semua file diunggah dalam satu panggilan `upload_asset`.
- `hemat.py result <out> nama=id …` menghasilkan objek `result` ringkas (log dipangkas).
- Claude tidak memeriksa bingkai video, dan laporannya hanya satu baris.
- Untuk riset: maksimal 3 pencarian, 5 sumber, dan ringkasan pendek.

Tip: kumpulkan beberapa pekerjaan, lalu kirim satu perintah "semua" di chat baru. Chat baru tidak membawa riwayat panjang.

## Kartun 3D (gaya video baru)

Di **Studio Video**, pilih **Gaya visual → Kartun 3D**. Hasilnya video tegak 9:16 1080p untuk Shorts, Reels dan TikTok.

**Apa yang dibuat**
- Dunia 3D orisinal bergaris tinta.
- Tokoh khas NEO: blangkon batik dengan hiasan emas, mata cokelat besar, pipi merona, syal bergaris, jaket berkancing emas, sarung tangan putih. Tokoh wanita memakai hijab.
- Kamera bergerak, label berwarna, judul pembuka, dan subtitle karaoke (kata aktif kuning).

**Pengaturan**
- **Video:** dunia utama (Antartika / Desa / Kota / Pantai), label topik (pita merah), dan judul pembuka 2 baris.
- **Per adegan:**
  - Lokasi 3D (13 lokasi; untuk Antartika ada markas, kapal & pesawat, dinding es, padang es + penguin, tanah hijau).
  - Kamera: lebar, sedang, dekat, udara, memutar, menggeser, naik.
  - Cahaya siang/senja dan salju.
  - Sampai 5 tokoh (penjelajah, pelaut, perwira, ilmuwan, warga, wanita berhijab, anak, tentara, penguin) dengan ekspresi dan gerakan.
  - Label di layar.
- Semua otomatis ditebak dari isi adegan, dan bisa diubah.

**Cara kerja render**
- Render tetap lewat Claude di chat dengan satu perintah: `tools/production/hemat.py`.
- `tools/production/kartun.py` menyusun data cerita lalu menjalankan komposisi Remotion `NEO` di `tools/kartun`, yaitu engine kartun 3D (three.js) plus `src/neo/*`: lokasi, tokoh, kamera, teks.
- Tidak ada kode animasi yang ditulis per video, jadi hemat token.
- Video dirender dalam beberapa bagian paralel (satu per inti CPU), lalu digabung dengan audio (VO + musik + efek suara).
- Perkiraan waktu render di container cloud 4 inti: ± 25 detik per 1 detik video.
