import { contentType, platformLabel } from '../catalog'
import type { Project, ResultVersion } from '../types'
import { CAMERA_MOVES, TRANSITIONS, vstyle } from './catalog'
import { secs } from './scenes'
import type { SceneSlot, VisualSettings } from './types'

export type VisualScope = 'all' | 'characters' | `scene:${number}`

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '…' : s)

export function buildVisualPrompt(p: Project, vs: VisualSettings, slots: SceneSlot[], scriptTitle: string, revision?: { prev: ResultVersion; note: string; scope: VisualScope }): string {
  const L: string[] = []
  L.push('Kamu adalah sutradara visual & storyboard artist di Departemen Produksi Visual studio konten "NEO AI STUDIO".')
  L.push('Ubah naskah yang sudah disetujui menjadi storyboard dan prompt siap pakai untuk generator gambar & video.')
  L.push('')
  L.push('== DATA PROYEK ==')
  L.push(`Proyek: ${p.name} · ${contentType(p.contentType).label} · Platform: ${p.platforms.map(platformLabel).join(', ') || '-'}`)
  L.push(`Brief: ${p.brief.trim() || '-'}`)
  L.push(`Judul naskah: ${scriptTitle}`)
  L.push('')
  L.push('== PENGATURAN VISUAL ==')
  L.push(`Gaya: ${vstyle(vs.style).label} (${vstyle(vs.style).look}) · Rasio ${vs.aspect} · panjang klip generator maks ${vs.clipSec} detik`)
  L.push('')
  L.push(`== ADEGAN (sudah dibagi dari naskah; JANGAN ubah jumlah, urutan, durasi, atau narasi) – ${slots.length} adegan ==`)
  for (const s of slots) {
    L.push(`Adegan ${s.n} [${s.label}] · ${secs(s.duration)} · butuh ${s.clips} klip`)
    L.push(`  Narasi: ${clip(s.narration, 900)}`)
    if (s.onScreen) L.push(`  Teks layar (ditambahkan saat editing, bukan di prompt): ${s.onScreen}`)
    if (s.scriptVisual) L.push(`  Arahan visual dari naskah: ${s.scriptVisual}`)
  }
  L.push('')
  L.push('== ATURAN ==')
  L.push('1. Visual harus sesuai isi narasi. Jangan menampilkan hal yang bertentangan dengan fakta di narasi. Bagian legenda/dugaan divisualkan sebagai dramatisasi/ilustrasi.')
  L.push('2. Buat lembar karakter (characters) dengan "appearance" fisik yang SANGAT spesifik dan tetap (usia, wajah, rambut, pakaian, ciri khas) dalam bahasa Inggris. Di setiap adegan rujuk karakter dengan id-nya saja; jangan menulis ulang atau mengubah penampilannya.')
  L.push('3. Buat daftar latar (locations) dan rujuk dengan id-nya.')
  L.push('4. "imagePrompt" = satu keyframe (subjek, aksi, komposisi, framing) dalam bahasa Inggris. "animationPrompt" = gerakan subjek & lingkungan selama adegan, bahasa Inggris.')
  L.push(`5. Jika adegan butuh lebih dari 1 klip, isi "clips" dengan tepat sejumlah klip itu: tiap klip satu prompt gerak bahasa Inggris yang menyambung. Jika 1 klip, "clips" berisi 1 prompt.`)
  L.push(`6. "camera" pilih/gabungkan dari: ${CAMERA_MOVES.join(', ')} (boleh ditambah detail). "transition" pilih dari: ${TRANSITIONS.join(', ')}.`)
  L.push('7. "lighting" spesifik (arah, warna, suasana). "visual" = deskripsi singkat bahasa Indonesia untuk tim.')
  L.push('8. Jangan memasukkan teks, huruf, subtitle, atau logo ke dalam gambar. Hindari meniru karakter/merek berhak cipta.')
  if (revision) {
    L.push('')
    L.push(`== REVISI: storyboard sebelumnya (v${revision.prev.v}) ==`)
    L.push(clip(revision.prev.storyboard ? JSON.stringify(revision.prev.storyboard) : revision.prev.text, 14000))
    L.push('')
    const scope = revision.scope === 'all' ? 'seluruh storyboard' : revision.scope === 'characters' ? 'lembar karakter & latar (terapkan ke semua adegan)' : `adegan ${revision.scope.split(':')[1]}`
    L.push(`== CATATAN REVISI DARI PENGGUNA (wajib diikuti) – fokus: ${scope} ==`)
    L.push(revision.note.trim())
    L.push('Pertahankan bagian lain kecuali perlu disesuaikan. Kembalikan storyboard LENGKAP.')
  }
  L.push('')
  L.push('== FORMAT JAWABAN ==')
  L.push('Balas HANYA satu objek JSON valid tanpa teks lain dan tanpa markdown:')
  L.push('{"title":"…","styleGuide":{"look":"…","palette":"…","lighting":"…","lens":"…"},"characters":[{"id":"C1","name":"…","role":"…","appearance":"…"}],"locations":[{"id":"L1","name":"…","description":"…"}],"scenes":[{"n":1,"visual":"…","characters":["C1"],"location":"L1","imagePrompt":"…","animationPrompt":"…","camera":"…","lighting":"…","transition":"…","clips":["…"]}]}')
  return L.join('\n')
}
