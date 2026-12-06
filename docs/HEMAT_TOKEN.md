# NEO – Mode Hemat Token (untuk Claude di chat)

Aturan: jangan baca file/dokumen lain, jangan tampilkan isi dokumen, jangan lihat bingkai video, jangan ringkas langkah. Laporan akhir: 1–2 baris.

## Render (koleksi `production`, artifact `86bf2271-1c2f-4eec-8775-044b601c1e2d`)
1. Repo `Tambohar88/Tambohar` sudah/clone ke `neo` (kedalaman 1). Gunakan `neo/tools/production/hemat.py`.
2. `db_list` koleksi `production` (atau `db_query status=="queued"` dengan proyeksi id/version saja). Untuk tiap job:
3. `db_get production/<id>` dengan **`as_file:true`** → simpan `job.json` (isi tidak masuk chat). Catat `version`.
4. Klaim: `db_write` merge `{status:"running", updatedAt:<ms>}` + `ifVersion`.
5. `python3 neo/tools/production/hemat.py render job.json media` → 1 baris `OK … | unggah: …`.
   Jika keluar `PERLU read_asset …`: `read_asset` tiap id → `media/<id>.<ext>`, lalu ulangi.
   Jika keluar `JALAN … | lanjutkan: … hemat.py wait <out>`: render masih berjalan (video panjang) → jalankan perintah `wait` itu, ulangi sampai `OK`. Jangan mulai render ulang.
6. `upload_asset` SEMUA path di baris itu dalam **satu** panggilan (≤10 file).
7. `python3 neo/tools/production/hemat.py result <out> <nama>=<id> …` → `db_write` merge `{status:"done", finishedAt, updatedAt, error:null, result:<keluaran>}` + `ifVersion`.
8. Gagal? `db_write` merge `{status:"failed", error:"<1 kalimat>"}`. Jangan mengaku berhasil.

**Kartun 3D** (`video.settings.style == "kartun3d"`): langkah sama persis. `hemat.py render` otomatis memasang mesin
(`npm ci` di `neo/tools/kartun`, sekali per container) dan merender dunia 3D + tokoh NEO dari data adegan – jangan menulis kode animasi.
Render lebih lama (±27 dtk kerja per 1 dtk video; video 3 menit ±80 menit → pakai `hemat.py wait`). Butuh Chromium headless (Playwright) di container.

**Rekaman suara sendiri** (`video.settings.voiceSource == "rekaman"`, `ownVoice.assetId`): `hemat.py render` meminta `read_asset` id rekaman (file video/audio) → `media/<id>.<ext>` seperti klip adegan; rekaman dipotong otomatis per adegan pada jeda.

**Suara Ardi (Azure)** (`audio.voice == "azure-ardi"`): butuh kunci Azure Speech di lingkungan render (env `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`, atau kredensial proxy Claude Code untuk host `<region>.tts.speech.microsoft.com`). Jangan pernah menulis kunci di chat/kode. Tanpa kunci: otomatis Wanita Tegas + peringatan.

**Suara natural** (`audio.voice` = `natural-tegas`/`natural-wanita`/`natural-pria-tegas`/`natural-pria`): render.py memasang `piper-tts` (PyPI) dan mengunduh model id_ID news_tts sekali per container (rilis GitHub sherpa-onnx, cadangan Hugging Face) ke `~/.cache/neo-voices`. Bila gagal (jaringan), otomatis memakai eSpeak/MBROLA dan menulis peringatan – laporkan apa adanya.

## Riset web (koleksi `research`)
Maks **3** pencarian web, maks **5** sumber, tanpa membuka halaman kecuali perlu. `summary` 1 paragraf, `keyFacts` ≤ 6, `angles` ≤ 3.
Bentuk `result` & aturan sumber sama dengan docs/RESEARCH_PROTOCOL.md (URL hanya dari hasil pencarian nyata; tidak cukup sumber → `failed`).
