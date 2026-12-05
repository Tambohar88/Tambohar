# Protokol Riset NEO AI STUDIO (STEP 8 – AI Research Department)

Dokumen ini adalah instruksi kerja untuk **Claude di percakapan** (Claude Code / chat yang punya pencarian web sungguhan) saat pengguna meminta *"jalankan riset NEO"*.
Claude yang berjalan **di dalam aplikasi** tidak punya akses internet, jadi riset **tidak pernah** dibuat oleh aplikasi.

## Lokasi data
- Artifact: `86bf2271-1c2f-4eec-8775-044b601c1e2d` (database cloud artifact Claude milik pengguna)
- Koleksi: `research` · dokumen: `research/<id>` (bentuk `ResearchRequest`, lihat `src/pm/research/types.ts`)
- Alat: `db_query` / `db_get` / `db_write` (server `claude-artifacts`). Setiap tulis ke dokumen yang sudah ada wajib memakai `ifVersion`.

## Langkah
1. **Ambil antrian** – `db_query` koleksi `research` dengan `status == "queued"` (atau `db_get research/<id>` bila id disebut).
2. **Klaim** – `db_write` patch `{status:"running", startedAt:<ms>, updatedAt:<ms>, worker:"Claude Code"}` dengan `ifVersion`.
3. **Cari** – jalankan beberapa kueri `WebSearch` (bahasa Indonesia & Inggris bila relevan). Perhatikan `category`, `questions`, `notes`, dan `revisionNote` (riset ulang).
4. **Bandingkan** – setiap fakta penting dicek di **≥ 2 sumber independen** (domain berbeda). Utamakan: akademik, arsip/pemerintah, museum, ensiklopedia, media kredibel.
5. **Klasifikasi** setiap poin: `fakta` (terdokumentasi sumber andal) · `dugaan` (hipotesis/teori) · `legenda` (cerita rakyat/tradisi lisan) · `opini` (pendapat/penafsiran).
   `verified: true` hanya jika didukung sumber andal yang benar-benar dibaca.
6. **Sumber** – hanya URL yang **benar-benar muncul** di hasil pencarian/halaman yang dibaca. Wajib `https://`. Jangan menebak URL, judul, tanggal, atau penerbit.
7. **Tulis hasil** – `db_write` patch `{status:"done", finishedAt, updatedAt, error:null, result:{…}}` dengan `ifVersion`.
   Jika tidak menemukan sumber yang cukup: `{status:"failed", error:"alasan"}` – **jangan mengarang**.
8. Laporkan ringkas ke pengguna dalam Bahasa Indonesia, sebutkan peringatan penting.

## Bentuk `result`
```json
{
  "summary": "Ringkasan penelitian (2–5 paragraf)",
  "keyFacts": [{ "text": "…", "kind": "fakta|dugaan|legenda|opini", "sources": ["S1","S2"], "verified": true, "note": "opsional" }],
  "timeline": [{ "when": "abad ke-9 / 1814 / 3 Des 2026", "event": "…", "kind": "fakta", "sources": ["S1"] }],
  "sources": [{ "id": "S1", "title": "…", "url": "https://…", "publisher": "…", "published": "2024-05-01 (opsional)", "type": "akademik|pemerintah|museum|ensiklopedia|media|blog|lainnya", "reliability": "tinggi|sedang|rendah", "note": "opsional" }],
  "comparison": [{ "topic": "…", "agree": "yang disepakati sumber", "differ": "perbedaan antarsumber", "sources": ["S1","S3"] }],
  "disputed": [{ "claim": "…", "views": [{ "view": "pandangan A", "sources": ["S2"] }] }],
  "warnings": ["informasi yang belum terverifikasi / perlu dicek"],
  "angles": [{ "title": "…", "hook": "…", "why": "…", "caution": "opsional" }],
  "method": { "engine": "Claude + WebSearch", "searchedAt": 1764900000000, "queries": ["…"] }
}
```

## Pengaman di aplikasi (`src/pm/research/validate.ts`)
- Sumber tanpa URL `https` atau id ganda **dibuang**; rujukan ke id yang tidak ada dihapus.
- Poin tanpa sumber, atau hanya bersumber "rendah", otomatis **belum terverifikasi (⚠)**.
- Peringatan otomatis: tidak ada sumber, sumber tunggal, satu domain saja, berita tanpa tanggal, berita > 7 hari.
- Semua teks ditampilkan sebagai teks biasa (tanpa HTML).

## Alur ke produksi
Riset selesai → **Teruskan ke proyek** → versi baru di tugas *Riset & Strategi* (status Review) → pengguna **Setujui** → otomatis menjadi bahan prompt departemen **Naskah (Scriptwriting)**, yang wajib menyajikan legenda/dugaan/opini sesuai labelnya.
