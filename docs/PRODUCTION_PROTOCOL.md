# Protokol Produksi NEO AI STUDIO (STEP 11 – AI Audio & Video Production Studio)

Instruksi kerja untuk **Claude di percakapan** (Claude Code di container cloud) saat pengguna meminta *"jalankan produksi NEO"*.
Aplikasi di claude.ai **tidak** bisa merender audio/video sendiri, dan tidak pernah menampilkan hasil palsu:
yang tampil di aplikasi hanyalah file yang benar-benar dirender di sini lalu diunggah sebagai aset artifact.

## Mesin yang dipakai (semua nyata, offline di container)
| Fungsi | Mesin |
|---|---|
| Text-to-speech bahasa Indonesia | eSpeak NG 1.51 + suara MBROLA `id1` (pria). Suara wanita = id1 dengan nada dasar & formant dinaikkan (sintetis). Kecepatan = kata per menit, nada & intonasi = varian suara (nada dasar + rentang nada). |
| Musik latar | Disintesis `render.py` (akor + pad + arpeggio, deterministik). Orisinal, tanpa sampel pihak ketiga → bebas royalti. |
| Video | ffmpeg 6.1: H.264 High + AAC 160 kbps, MP4 `+faststart`, 30 fps, 1080×1920 (9:16) / 1920×1080 (16:9) atau 720p; transisi `xfade`; subtitle dibakar dengan libass + file SRT; loudness −14 LUFS. |

## Lokasi data
- Artifact: `86bf2271-1c2f-4eec-8775-044b601c1e2d`
- Antrean: koleksi `production` · dokumen `production/<id>` (bentuk `ProductionJob`, lihat `src/pm/production/types.ts`)
- Aset unggahan pengguna (klip/gambar adegan): `video.scenes[].media.assetId`
- Alat: `db_query`/`db_get`/`db_write`, `read_asset`, `upload_asset` (server `claude-artifacts`). Tulis ke dokumen yang sudah ada wajib memakai `ifVersion`.

## Langkah
1. **Prasyarat (sekali per container)**: `apt-get install -y espeak-ng mbrola mbrola-id1` (ffmpeg, numpy, Pillow sudah ada).
2. **Ambil antrean** – `db_query` koleksi `production` dengan `status == "queued"` (atau `db_get production/<id>`).
3. **Klaim** – `db_write` merge `{status:"running", startedAt, updatedAt, worker:"Claude Code"}` dengan `ifVersion`.
4. **Simpan job** – tulis isi dokumen ke `job.json` (persis, jangan diubah). Perhatikan `note` (catatan render ulang) – terapkan dengan mengubah pengaturan di `job.json` hanya bila catatan memintanya secara jelas.
5. **Unduh media** (khusus video) – untuk tiap `media.assetId`: `read_asset` (bagian 4 MiB bila besar, gabungkan, cek sha256) → simpan sebagai `media/<assetId>.<ext>`.
6. **Render** – (gaya `kartun3d`: `render.py` otomatis memakai `tools/kartun` lewat `tools/production/kartun.py`; perlu `npm ci` di `tools/kartun` dan Chromium headless)  `python3 tools/production/render.py job.json media out`. Periksa `out/manifest.json` (durasi, peringatan, log). Ambil 2–3 bingkai dengan ffmpeg dan **lihat** hasilnya sebelum diunggah.
7. **Unggah** – `upload_asset` semua file di `out/` kecuali `manifest.json` (maks 10 file per panggilan, ≤ 32 MiB per file). Ekstensi yang dipakai: `.mp4` (video & pratinjau audio AAC), `.zip` (paket MP3/WAV/SRT, tanpa kompresi), `.jpg` (poster).
   Catat `{nama file: opaque_id}` ke `uploads.json`.
8. **Tulis hasil** – `python3 tools/production/result.py out/manifest.json uploads.json` → `db_write` merge `{status:"done", finishedAt, updatedAt, error:null, result:<keluaran>}` dengan `ifVersion`.
   Jika gagal: `{status:"failed", error:"alasan singkat"}` – **jangan pernah menulis id aset yang tidak ada**.
9. Laporkan ringkas ke pengguna dalam Bahasa Indonesia (durasi, ukuran, peringatan).

## Bentuk `result`
```json
{
  "files": [
    { "assetId": "<32 heks>", "role": "video", "format": "mp4", "aspect": "9:16", "width": 1080, "height": 1920, "durationSec": 61.2, "sizeBytes": 18000000, "name": "judul-9x16-1080p.mp4", "label": "Video 9:16 1080p (Shorts/Reels/TikTok)", "posterId": "<32 heks>" },
    { "assetId": "<32 heks>", "role": "video-pack", "format": "zip", "name": "judul-paket.zip", "label": "Paket: subtitle SRT, voice over MP3/WAV, musik MP3", "contains": ["subtitle-9x16.srt", "voice.mp3", "voice.wav", "music.mp3", "INFO.txt"], "mp3Entry": "voice.mp3", "sizeBytes": 1500000 },
    { "assetId": "<32 heks>", "role": "audio-preview", "format": "m4a", "name": "judul-vo-preview.mp4", "label": "Voice over (pratinjau, AAC)", "durationSec": 58.3, "sizeBytes": 900000 },
    { "assetId": "<32 heks>", "role": "audio-pack", "format": "zip", "name": "judul-vo.zip", "label": "Paket audio: MP3 + WAV + subtitle SRT", "contains": ["voice.mp3", "voice.wav", "subtitle.srt", "INFO.txt"], "mp3Entry": "voice.mp3", "sizeBytes": 6000000 }
  ],
  "durationSec": 61.2,
  "timeline": [{ "key": "hook", "label": "Hook", "start": 0, "end": 3.2 }],
  "engine": "ffmpeg 6.1 (libx264/AAC) + libass · eSpeak NG 1.51 + MBROLA id1 …",
  "warnings": ["Adegan 1 (Hook): durasi 3.0 dtk → 3.2 dtk agar voice over tidak terpotong"],
  "log": ["…"],
  "renderSec": 23.4,
  "renderedAt": 1764900000000
}
```

## Mengapa ZIP & MP4 untuk audio?
Penyimpanan aset artifact menerima MP4/ZIP/JPG tetapi **tidak** MP3/WAV, dan unduhan dari halaman mengizinkan `.mp3`/`.zip`/`.mp4` tetapi tidak `.wav`.
Maka: pratinjau audio disimpan sebagai MP4 berisi AAC (bisa diputar), MP3 + WAV + SRT disimpan dalam ZIP tanpa kompresi.
Aplikasi mengekstrak `voice.mp3` langsung dari ZIP untuk tombol **Unduh MP3**; WAV tersedia di dalam ZIP.

## Pengaman di aplikasi (`src/pm/production/build.ts → normalizeProdResult`)
- File tanpa `assetId` 32 heks, peran atau format tak dikenal **dibuang**; pemutar menampilkan "file tidak ditemukan" bila aset terhapus.
- Semua teks dari dokumen ditampilkan sebagai teks biasa.
- Hapus pekerjaan di Pustaka Produksi bisa sekaligus menghapus file hasilnya (tindakan pengguna, tidak bisa dibatalkan).
