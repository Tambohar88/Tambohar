import type { RobotId } from '../config/robots'
import type { ZoneId } from '../config/layout'
import { contentType, formatDuration, platformLabel, PLATFORMS } from './catalog'
import type { DeptId, Project } from './types'
import type { MediaIntegrationId } from './ai/integrations'

/**
 * STEP 7 – registri departemen. Setiap departemen = modul terpisah:
 * - `textAI`: tugas teks yang dikerjakan Claude (penyedia nyata, lihat ai/claudeProvider.ts)
 * - `media`: integrasi API media (gambar/suara/video/publikasi) – antarmuka tersedia,
 *   status ditampilkan apa adanya (lihat ai/integrations.ts). Tidak ada hasil simulasi.
 * Menambah departemen baru cukup dengan menambah entri di sini.
 */
export interface Department {
  id: DeptId
  name: string
  robot: RobotId
  zone: ZoneId
  color: string
  icon: string
  /** tanggung jawab singkat */
  mission: string
  /** keluaran teks yang diminta dari AI */
  deliverable: string
  media: MediaIntegrationId[]
  /** instruksi khusus departemen untuk Claude */
  instructions: (p: Project) => string
}

const words = (p: Project) => (p.durationSec ? Math.round(p.durationSec * 2.2) : null)
const specs = (p: Project) => p.platforms.map((id) => `${platformLabel(id)} (${PLATFORMS.find((x) => x.id === id)?.spec ?? ''})`).join(', ')

export const DEPARTMENTS: Department[] = [
  {
    id: 'riset',
    name: 'Riset & Strategi',
    robot: 'orbit',
    zone: 'control',
    color: '#38e1ff',
    icon: 'control',
    mission: 'Analisis audiens, sudut cerita, dan strategi konten.',
    deliverable: 'Brief strategi',
    media: [],
    instructions: () => `Susun BRIEF STRATEGI berisi:
1. Target audiens (siapa, masalah/keinginan mereka).
2. Tujuan konten & pesan utama (1 kalimat).
3. Tiga sudut/ide konten, masing-masing dengan hook pembuka; tandai satu yang direkomendasikan beserta alasannya.
4. Gaya & nada penyampaian.
5. Risiko/hal yang perlu dicek pengguna.
Jangan mengarang data, statistik, atau tren spesifik: kamu tidak punya akses internet. Jika perlu data, tulis sebagai "[perlu dicek: ...]".`,
  },
  {
    id: 'naskah',
    name: 'Naskah (Scriptwriting)',
    robot: 'pixi',
    zone: 'workspace',
    color: '#a43cff',
    icon: 'workspace',
    mission: 'Naskah profesional: hook, narasi, transisi, klimaks, penutup, CTA + estimasi durasi voice-over – tanpa mengubah fakta riset.',
    // STEP 8: naskah wajib menghormati label riset (fakta/dugaan/legenda/opini & status verifikasi)
    deliverable: 'Naskah final',
    media: [],
    instructions: (p) => {
      const t = contentType(p.contentType)
      const guard = `\nATURAN FAKTA: gunakan hanya informasi dari hasil Riset di atas. Hal berlabel LEGENDA, DUGAAN, atau OPINI wajib disampaikan sebagai legenda/dugaan/opini (mis. "menurut cerita rakyat…", "diduga…"), bukan fakta. Poin bertanda ⚠ (belum terverifikasi) jangan dijadikan klaim pasti. Jangan menambah fakta, angka, atau kutipan baru.`
      if (t.media === 'video' || t.media === 'audio')
        return `Tulis NASKAH lengkap untuk durasi ${formatDuration(p.durationSec)} (± ${words(p)} kata ucapan).
Format per segmen: [mm:ss–mm:ss] JUDUL SEGMEN, lalu "Narasi:" (teks yang diucapkan)${t.media === 'video' ? ' dan "Teks layar:" (teks singkat di layar)' : ''}.
Mulai dengan hook kuat di 3 detik pertama, akhiri dengan ajakan bertindak (CTA). Pastikan total waktu pas dengan durasi.` + guard
      if (t.media === 'image')
        return `Tulis isi CAROUSEL 6–10 slide: per slide "Slide N – Judul" + teks singkat (maks 25 kata). Slide 1 = hook, slide terakhir = CTA.` + guard
      return `Tulis ARTIKEL lengkap (700–1200 kata) dengan judul, pembuka yang memikat, subjudul, dan penutup + CTA. Sertakan daftar sumber di akhir bila hasil riset memuat tautan.` + guard
    },
  },
  {
    id: 'visual',
    name: 'Produksi Visual',
    robot: 'lumi',
    zone: 'workspace',
    color: '#1f8bff',
    icon: 'focus',
    mission: 'Storyboard per adegan: durasi, visual direction, prompt gambar & animasi, kamera, cahaya, karakter konsisten, transisi.',
    deliverable: 'Storyboard + prompt gambar & video',
    media: ['image-gen', 'video-gen'],
    instructions: (p) => `Buat STORYBOARD berdasarkan naskah (jika ada) – ikuti urutan adegan, timestamp, "Visual:" dan "Teks layar:" dari naskah; jangan mengubah narasi/fakta. Untuk tiap adegan/slide:
- Nomor & waktu, deskripsi visual, jenis shot/komposisi, teks di layar, transisi.
- "Prompt gambar (EN):" satu prompt bahasa Inggris siap dipakai generator gambar.
Sertakan juga palet warna, gaya visual, dan ide thumbnail/cover. Format/rasio: ${specs(p)}.`,
  },
  {
    id: 'audio',
    name: 'Audio & Voice Over',
    robot: 'pixi',
    zone: 'gaming',
    color: '#ff3cf0',
    icon: 'soundOn',
    mission: 'Arahan voice over, musik, dan efek suara.',
    deliverable: 'Voice over MP3/WAV + arahan audio',
    media: ['tts'],
    instructions: () => `Buat PAKET ARAHAN AUDIO:
1. Skrip voice over siap rekam dari naskah yang disetujui (kata-kata narasi JANGAN diubah agar fakta tetap sama), dengan timestamp dari naskah, tanda jeda [jeda], penekanan *kata*, dan tempo sesuai estimasi durasi VO di naskah.
2. Karakter suara yang disarankan (gender, usia, emosi, kecepatan).
3. Musik latar per bagian (mood, tempo BPM, instrumen) – tanpa menyebut lagu berhak cipta.
4. Daftar efek suara dengan waktu kemunculan.`,
  },
  {
    id: 'editing',
    name: 'Editing & Produksi',
    robot: 'nexo',
    zone: 'workspace',
    color: '#e9edf7',
    icon: 'overview',
    mission: 'Rencana edit, ritme, subtitle, dan spesifikasi ekspor.',
    deliverable: 'Video MP4 + rencana edit',
    media: ['video-render'],
    instructions: (p) => `Buat RENCANA EDIT (edit decision list):
1. Tabel urutan klip mengikuti timestamp & transisi naskah: waktu, sumber (footage/gambar/VO), aksi edit, transisi, teks/subtitle.
2. Ritme & pacing per bagian, gaya subtitle.
3. Checklist QA sebelum ekspor.
4. Spesifikasi ekspor per platform: ${specs(p)} (resolusi, rasio, fps, format, durasi maks).`,
  },
  {
    id: 'publikasi',
    name: 'Publikasi & SEO',
    robot: 'volt',
    zone: 'control',
    color: '#3cf08a',
    icon: 'top',
    mission: 'Judul, caption, hashtag, dan rencana unggah per platform.',
    deliverable: 'Paket publikasi',
    media: ['publish-api'],
    instructions: (p) => `Buat PAKET PUBLIKASI untuk tiap platform berikut: ${p.platforms.map(platformLabel).join(', ')}.
Per platform: 3 opsi judul, caption/deskripsi siap tempel, 5–15 hashtag relevan, teks thumbnail/cover, dan CTA.
Tambahkan saran jadwal unggah sebagai panduan umum (tandai bahwa perlu disesuaikan dengan data analitik akun).`,
  },
]

export const deptById = (id: DeptId) => DEPARTMENTS.find((d) => d.id === id)!
export const DEPT_ORDER: DeptId[] = DEPARTMENTS.map((d) => d.id)
