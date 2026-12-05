import type { ClaimKind, Reliability, ResearchResult, ResearchSource, SourceType } from './types'

/**
 * Menormalkan hasil riset yang ditulis ke database (data dari luar halaman = tidak dipercaya):
 * - sumber tanpa URL https dibuang (tidak ada sumber tanpa tautan)
 * - rujukan ke id sumber yang tidak ada dihapus
 * - klaim tanpa sumber → otomatis "belum terverifikasi"
 * - peringatan otomatis ditambahkan (sumber tunggal, sumber lemah, berita tanpa tanggal)
 */
const KINDS: ClaimKind[] = ['fakta', 'dugaan', 'legenda', 'opini']
const TYPES: SourceType[] = ['akademik', 'pemerintah', 'museum', 'ensiklopedia', 'media', 'blog', 'lainnya']
const REL: Reliability[] = ['tinggi', 'sedang', 'rendah']
const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const pick = <T extends string>(v: unknown, list: T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

export function isHttpsUrl(u: string) {
  try {
    return new URL(u).protocol === 'https:'
  } catch {
    return false
  }
}
export const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export interface NormalizedResult extends ResearchResult {
  autoWarnings: string[]
  dropped: number
}

export function normalizeResult(raw: unknown, category?: string): NormalizedResult | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  let dropped = 0
  const seen = new Set<string>()
  const sources: ResearchSource[] = []
  for (const s of arr<Record<string, unknown>>(r.sources)) {
    const url = str(s?.url, 2000)
    const id = str(s?.id, 12) || 'S' + (sources.length + 1)
    if (!isHttpsUrl(url) || seen.has(id)) {
      dropped++
      continue
    }
    seen.add(id)
    sources.push({
      id, url,
      title: str(s.title, 300) || hostOf(url),
      publisher: str(s.publisher, 160) || hostOf(url),
      published: str(s.published, 40) || undefined,
      type: pick(s.type, TYPES, 'lainnya'),
      reliability: pick(s.reliability, REL, 'sedang'),
      note: str(s.note, 400) || undefined,
    })
  }
  const ids = new Set(sources.map((s) => s.id))
  const refs = (v: unknown) => arr<string>(v).filter((x) => typeof x === 'string' && ids.has(x))
  const relOf = (id: string) => sources.find((s) => s.id === id)?.reliability

  const keyFacts = arr<Record<string, unknown>>(r.keyFacts).map((f) => {
    const srcs = refs(f.sources)
    const strong = srcs.some((id) => relOf(id) !== 'rendah')
    return { text: str(f.text, 1200), kind: pick(f.kind, KINDS, 'dugaan'), sources: srcs, verified: f.verified === true && srcs.length > 0 && strong, note: str(f.note, 400) || undefined }
  }).filter((f) => f.text)

  const result: NormalizedResult = {
    summary: str(r.summary, 6000),
    keyFacts,
    timeline: arr<Record<string, unknown>>(r.timeline).map((t) => ({ when: str(t.when, 80), event: str(t.event, 800), kind: KINDS.includes(t.kind as ClaimKind) ? (t.kind as ClaimKind) : undefined, sources: refs(t.sources) })).filter((t) => t.event),
    sources,
    comparison: arr<Record<string, unknown>>(r.comparison).map((c) => ({ topic: str(c.topic, 200), agree: str(c.agree, 1200), differ: str(c.differ, 1200), sources: refs(c.sources) })).filter((c) => c.topic),
    disputed: arr<Record<string, unknown>>(r.disputed).map((d) => ({ claim: str(d.claim, 600), views: arr<Record<string, unknown>>(d.views).map((v) => ({ view: str(v.view, 800), sources: refs(v.sources) })).filter((v) => v.view) })).filter((d) => d.claim),
    warnings: arr<unknown>(r.warnings).map((w) => str(w, 600)).filter(Boolean),
    angles: arr<Record<string, unknown>>(r.angles).map((a) => ({ title: str(a.title, 200), hook: str(a.hook, 600), why: str(a.why, 800), caution: str(a.caution, 400) || undefined })).filter((a) => a.title),
    method: {
      engine: str((r.method as Record<string, unknown>)?.engine, 120) || 'tidak disebutkan',
      searchedAt: Number((r.method as Record<string, unknown>)?.searchedAt) || 0,
      queries: arr<unknown>((r.method as Record<string, unknown>)?.queries).map((q) => str(q, 200)).filter(Boolean),
    },
    autoWarnings: [],
    dropped,
  }

  const w = result.autoWarnings
  if (!sources.length) w.push('Tidak ada sumber bertautan yang valid – seluruh isi riset ini BELUM TERVERIFIKASI.')
  if (dropped) w.push(`${dropped} sumber dibuang karena tidak punya tautan https yang valid atau id ganda.`)
  const unverified = keyFacts.filter((f) => !f.verified).length
  if (unverified) w.push(`${unverified} dari ${keyFacts.length} poin utama belum terverifikasi sumber andal.`)
  const single = keyFacts.filter((f) => f.kind === 'fakta' && f.sources.length === 1).length
  if (single) w.push(`${single} fakta hanya didukung satu sumber – sebaiknya dicek silang sebelum dipakai.`)
  const domains = new Set(sources.map((s) => hostOf(s.url)))
  if (sources.length && domains.size < 2) w.push('Semua sumber berasal dari satu situs – belum ada perbandingan antarsumber.')
  if (category === 'berita' && sources.some((s) => !s.published)) w.push('Ada sumber berita tanpa tanggal terbit – pastikan informasinya masih terbaru.')
  if (category === 'berita' && result.method.searchedAt) {
    const days = (Date.now() - result.method.searchedAt) / 86400000
    if (days > 7) w.push(`Riset berita ini dibuat ${Math.floor(days)} hari lalu – kemungkinan sudah ada perkembangan baru.`)
  }
  return result
}
