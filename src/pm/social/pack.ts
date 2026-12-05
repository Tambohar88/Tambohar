import { contentType, platformLabel } from '../catalog'
import { referenceVersion } from '../ai/prompt'
import { extractJson } from '../script/parse'
import { researchRef } from '../script/prompt'
import type { DeptId, Project, ResultDoc, ResultVersion } from '../types'
import { LIMITS, social, socialOf, YT_CATEGORIES, ytCategory } from './catalog'
import type { PostContent, SocialPack, SocialPlatform, SocialSection, ThumbnailIdea } from './types'

export const SECTION_LABEL: Record<SocialSection, string> = {
  all: 'Seluruh paket', youtube: 'YouTube (judul, deskripsi, tag, kategori)', instagram: 'Caption Instagram', tiktok: 'Caption TikTok', thumbnails: 'Ide thumbnail',
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '\n[…dipotong]' : s)

/** prompt Claude: paket media sosial dari naskah & riset yang disetujui */
export function buildSocialPrompt(p: Project, results: Partial<Record<DeptId, ResultDoc>>, revision?: { prev: ResultVersion; note: string; section: SocialSection }): string {
  const ct = contentType(p.contentType)
  const plats = socialOf(p)
  const L: string[] = []
  L.push('Kamu adalah manajer media sosial di Departemen Publikasi studio konten "NEO AI STUDIO".')
  L.push('Buat paket publikasi berbahasa Indonesia yang menarik, jujur, dan sesuai aturan platform.')
  L.push('')
  L.push('== DATA PROYEK ==')
  L.push(`Nama proyek: ${p.name}`)
  L.push(`Jenis konten: ${ct.label} · Platform: ${p.platforms.map(platformLabel).join(', ')}`)
  L.push(`Platform media sosial yang dikelola: ${plats.map((x) => social(x).label).join(', ')}`)
  L.push(`Brief: ${p.brief.trim() || '(tidak ada)'}`)
  const nv = referenceVersion(p, results.naskah)
  if (nv) {
    L.push('')
    L.push(`== NASKAH (v${nv.v}) – isi video yang akan dipublikasikan ==`)
    L.push(clip(nv.text, 7000))
  }
  const res = researchRef(p, results.riset)
  if (res) {
    L.push('')
    L.push(`== HASIL RISET (${res.approved ? 'disetujui' : 'draf'}) – sumber fakta ==`)
    L.push(clip(res.text, 5000))
  }
  L.push('')
  L.push('== ATURAN WAJIB ==')
  L.push('1. Jangan menambah fakta, angka, atau klaim yang tidak ada di naskah/riset. Legenda/dugaan disebut sebagai legenda/dugaan. Tanpa clickbait yang menyesatkan.')
  L.push(`2. YouTube: 3 opsi judul (maks ${LIMITS.ytTitle} karakter, kata kunci utama di depan), deskripsi (maks ${LIMITS.ytDescription} karakter: 2 baris pembuka kuat, ringkasan, poin/bab bila relevan, ajakan, hashtag 3–5 di akhir), tag (total maks ${LIMITS.ytTagsChars} karakter), categoryId resmi YouTube.`)
  L.push(`3. Instagram: caption maks ${LIMITS.igCaption} karakter (kalimat pertama = hook, paragraf pendek, ajakan), hashtag 8–15 (maks ${LIMITS.igHashtags}).`)
  L.push(`4. TikTok: caption singkat padat (maks ${LIMITS.ttCaption} karakter, idealnya < 150), hashtag 3–6.`)
  L.push('5. Hashtag tanpa spasi, diawali #, campuran umum & spesifik niche, relevan dengan isi.')
  L.push('6. 3 ide thumbnail: konsep, teks besar (≤ 4 kata), komposisi, dan imagePrompt (bahasa Inggris) untuk generator gambar.')
  L.push('7. Kategori konten internal (primary, secondary, audience) dan 2–3 saran waktu unggah sebagai panduan umum (tandai perlu dicek dengan analitik akun).')
  L.push(`Kategori YouTube yang valid: ${YT_CATEGORIES.map((c) => `${c.id}=${c.label}`).join(', ')}.`)
  if (revision) {
    L.push('')
    L.push(`== REVISI: paket sebelumnya (v${revision.prev.v}) ==`)
    L.push(clip(revision.prev.social ? JSON.stringify(revision.prev.social) : revision.prev.text, 9000))
    L.push('')
    L.push(`== CATATAN REVISI DARI PENGGUNA (wajib diikuti) – fokus: ${SECTION_LABEL[revision.section]} ==`)
    L.push(revision.note.trim())
    L.push(revision.section === 'all' ? 'Tulis ulang paket LENGKAP.' : `Ubah terutama bagian "${SECTION_LABEL[revision.section]}", bagian lain dipertahankan. Kembalikan paket LENGKAP.`)
  }
  L.push('')
  L.push('== FORMAT JAWABAN SOSIAL ==')
  L.push('Balas HANYA dengan satu objek JSON valid, tanpa teks lain:')
  L.push('{"youtube":{"titles":["…","…","…"],"description":"…","tags":["…"],"categoryId":27},"instagram":{"caption":"…","hashtags":["#…"]},"tiktok":{"caption":"…","hashtags":["#…"]},"thumbnails":[{"concept":"…","textOverlay":"…","composition":"…","imagePrompt":"…"}],"category":{"primary":"…","secondary":"…","audience":"…"},"scheduleTips":["…"]}')
  return L.join('\n')
}

const s = (x: unknown, n: number) => (typeof x === 'string' ? x.trim().slice(0, n) : '')
/** hashtag: diawali #, tanpa spasi/tanda baca, unik */
export function normTags(x: unknown, max = 40): string[] {
  const arr = Array.isArray(x) ? x : typeof x === 'string' ? x.split(/[\s,]+/) : []
  const out: string[] = []
  for (const t of arr) {
    if (typeof t !== 'string') continue
    const v = '#' + t.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '')
    if (v.length > 1 && !out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v.slice(0, 60))
  }
  return out.slice(0, max)
}

/** normalisasi paket (data AI/DB tidak dipercaya). null bila tidak lengkap. */
export function normalizePack(raw: unknown): SocialPack | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, Record<string, unknown>>
  const yt = r.youtube ?? {}
  const titles = (Array.isArray(yt.titles) ? yt.titles : [yt.title]).map((t) => s(t, 150)).filter(Boolean).slice(0, 5)
  const ig = r.instagram ?? {}
  const tt = r.tiktok ?? {}
  if (!titles.length && !s(ig.caption, 10) && !s(tt.caption, 10)) return null
  const thumbs: ThumbnailIdea[] = (Array.isArray(r.thumbnails) ? r.thumbnails : [])
    .map((t) => (t ?? {}) as Record<string, unknown>)
    .map((t) => ({ concept: s(t.concept, 400), textOverlay: s(t.textOverlay, 60), composition: s(t.composition, 400), imagePrompt: s(t.imagePrompt, 800) }))
    .filter((t) => t.concept)
    .slice(0, 5)
  const cat = (r.category ?? {}) as Record<string, unknown>
  const cid = Number(yt.categoryId)
  return {
    youtube: {
      titles,
      pick: Math.min(Math.max(0, Number(yt.pick) || 0), Math.max(0, titles.length - 1)),
      description: s(yt.description, 6000),
      tags: (Array.isArray(yt.tags) ? yt.tags : []).map((t) => s(t, 100).replace(/^#/, '')).filter(Boolean).slice(0, 40),
      categoryId: ytCategory(cid) ? cid : 22,
    },
    instagram: { caption: s(ig.caption, 2500), hashtags: normTags(ig.hashtags) },
    tiktok: { caption: s(tt.caption, 2500), hashtags: normTags(tt.hashtags) },
    thumbnails: thumbs,
    category: { primary: s(cat.primary, 80), secondary: s(cat.secondary, 80), audience: s(cat.audience, 200) },
    scheduleTips: (Array.isArray(r.scheduleTips) ? r.scheduleTips : []).map((t) => s(t, 240)).filter(Boolean).slice(0, 5),
  }
}

export const parsePack = (text: string) => normalizePack(extractJson(text))

export interface PackIssue {
  level: 'err' | 'warn'
  where: SocialPlatform | 'thumbnails'
  text: string
}

/** pemeriksaan batas resmi platform */
export function checkContent(platform: SocialPlatform, c: PostContent): PackIssue[] {
  const out: PackIssue[] = []
  const add = (level: PackIssue['level'], text: string) => out.push({ level, where: platform, text })
  if (platform === 'youtube') {
    if (!c.title?.trim()) add('err', 'Judul YouTube kosong.')
    if ((c.title ?? '').length > LIMITS.ytTitle) add('err', `Judul ${c.title!.length}/${LIMITS.ytTitle} karakter – terlalu panjang.`)
    if (/[<>]/.test(c.title ?? '') || /[<>]/.test(c.description ?? '')) add('err', 'YouTube tidak menerima karakter < atau > di judul/deskripsi.')
    if ((c.description ?? '').length > LIMITS.ytDescription) add('err', `Deskripsi ${c.description!.length}/${LIMITS.ytDescription} karakter.`)
    const tagChars = (c.tags ?? []).join(',').length
    if (tagChars > LIMITS.ytTagsChars) add('err', `Tag ${tagChars}/${LIMITS.ytTagsChars} karakter.`)
    if (!ytCategory(c.categoryId)) add('warn', 'Kategori YouTube belum dipilih.')
  } else {
    const max = platform === 'instagram' ? LIMITS.igCaption : LIMITS.ttCaption
    const full = captionWithTags(c)
    if (!c.caption?.trim()) add('err', 'Caption kosong.')
    if (full.length > max) add('err', `Caption + hashtag ${full.length}/${max} karakter.`)
    if (platform === 'instagram' && c.hashtags.length > LIMITS.igHashtags) add('err', `Instagram maksimal ${LIMITS.igHashtags} hashtag (sekarang ${c.hashtags.length}).`)
    if (platform === 'tiktok' && full.length > 150) add('warn', 'Caption TikTok > 150 karakter – sebagian terpotong di layar.')
  }
  if (!c.hashtags.length) add('warn', 'Belum ada hashtag.')
  return out
}

export const captionWithTags = (c: PostContent) => [c.caption?.trim(), c.hashtags.join(' ')].filter(Boolean).join('\n\n')

/** isi posting awal dari paket */
export function contentFromPack(pack: SocialPack, platform: SocialPlatform): PostContent {
  if (platform === 'youtube')
    return {
      title: pack.youtube.titles[pack.youtube.pick] ?? pack.youtube.titles[0] ?? '',
      description: pack.youtube.description,
      tags: pack.youtube.tags,
      categoryId: pack.youtube.categoryId,
      hashtags: normTags(pack.youtube.description.match(/#[\p{L}\p{N}_]+/gu) ?? []),
      thumbnail: pack.thumbnails[0] ?? null,
      privacy: 'private',
    }
  const src = platform === 'instagram' ? pack.instagram : pack.tiktok
  return { caption: src.caption, hashtags: src.hashtags, thumbnail: pack.thumbnails[0] ?? null, privacy: 'public' }
}

export function packToText(p: SocialPack): string {
  const L: string[] = []
  L.push('PAKET MEDIA SOSIAL')
  L.push('')
  L.push('1. YOUTUBE')
  p.youtube.titles.forEach((t, i) => L.push(`   Judul ${i + 1}${i === p.youtube.pick ? ' (dipilih)' : ''}: ${t}`))
  L.push(`   Kategori: ${ytCategory(p.youtube.categoryId)?.label ?? '-'} (${p.youtube.categoryId})`)
  L.push(`   Tag: ${p.youtube.tags.join(', ')}`)
  L.push('   Deskripsi:')
  L.push(p.youtube.description.split('\n').map((x) => '   ' + x).join('\n'))
  L.push('')
  L.push('2. CAPTION INSTAGRAM')
  L.push(p.instagram.caption)
  L.push(p.instagram.hashtags.join(' '))
  L.push('')
  L.push('3. CAPTION TIKTOK')
  L.push(p.tiktok.caption)
  L.push(p.tiktok.hashtags.join(' '))
  L.push('')
  L.push('4. IDE THUMBNAIL')
  p.thumbnails.forEach((t, i) => L.push(`   ${i + 1}. ${t.concept} · teks: "${t.textOverlay}" · komposisi: ${t.composition}\n      prompt: ${t.imagePrompt}`))
  L.push('')
  L.push(`5. KATEGORI: ${p.category.primary}${p.category.secondary ? ' / ' + p.category.secondary : ''} · audiens: ${p.category.audience}`)
  if (p.scheduleTips.length) {
    L.push('')
    L.push('6. SARAN WAKTU UNGGAH (panduan umum – cek analitik akun)')
    p.scheduleTips.forEach((t) => L.push('   • ' + t))
  }
  return L.join('\n')
}

/** sidik isi posting – persetujuan hanya berlaku untuk isi yang persis sama */
export function postHash(x: { platform: string; account: string; content: PostContent; media: unknown; scheduledAt: number | null }): string {
  const str = JSON.stringify([x.platform, x.account, x.content, x.media, x.scheduledAt])
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 16777619)
    h2 = Math.imul(h2 + c, 2654435761)
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}
