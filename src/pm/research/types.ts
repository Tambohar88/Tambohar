/**
 * STEP 8 – AI Research Department: model data.
 *
 * Alur "semua dari Claude":
 * 1. Aplikasi membuat PERMINTAAN riset (status `queued`) di database cloud: research/<id>.
 * 2. Claude di percakapan (Claude Code / claude.ai) – yang punya pencarian web sungguhan –
 *    mengambil permintaan, meriset, lalu menulis `result` (status `done`).
 *    Protokolnya: docs/RESEARCH_PROTOCOL.md.
 * 3. Aplikasi menampilkan hasil & meneruskannya ke proyek (tugas Riset → Naskah).
 * Claude di dalam aplikasi TIDAK bisa membuka internet, jadi tidak dipakai untuk mencari fakta.
 */
export type ResearchCategory = 'sejarah' | 'misteri' | 'teknologi' | 'fakta' | 'berita'
export type ResearchStatus = 'queued' | 'running' | 'done' | 'failed'
export type ClaimKind = 'fakta' | 'dugaan' | 'legenda' | 'opini'
export type SourceType = 'akademik' | 'pemerintah' | 'museum' | 'ensiklopedia' | 'media' | 'blog' | 'lainnya'
export type Reliability = 'tinggi' | 'sedang' | 'rendah'

export interface ResearchSource {
  /** id pendek, mis. "S1" – dirujuk oleh fakta/kronologi */
  id: string
  title: string
  url: string
  publisher: string
  /** tanggal terbit bila diketahui (bebas, mis. "2024-03-12") */
  published?: string
  type: SourceType
  reliability: Reliability
  note?: string
}

export interface ResearchClaim {
  text: string
  kind: ClaimKind
  sources: string[]
  /** true hanya bila didukung ≥ 1 sumber andal yang benar-benar dibaca */
  verified: boolean
  note?: string
}

export interface TimelineItem {
  when: string
  event: string
  kind?: ClaimKind
  sources: string[]
}

export interface SourceComparison {
  topic: string
  agree: string
  differ: string
  sources: string[]
}

export interface DisputedItem {
  claim: string
  views: { view: string; sources: string[] }[]
}

export interface StoryAngle {
  title: string
  hook: string
  why: string
  caution?: string
}

export interface ResearchResult {
  summary: string
  keyFacts: ResearchClaim[]
  timeline: TimelineItem[]
  sources: ResearchSource[]
  comparison: SourceComparison[]
  disputed: DisputedItem[]
  warnings: string[]
  angles: StoryAngle[]
  method: { engine: string; searchedAt: number; queries: string[] }
}

export interface ResearchRequest {
  schema: 1
  id: string
  topic: string
  category: ResearchCategory
  /** pertanyaan spesifik (opsional) */
  questions: string[]
  notes: string
  /** proyek tujuan (opsional) – hasil bisa diteruskan ke tugas Riset proyek ini */
  projectId: string | null
  status: ResearchStatus
  createdAt: number
  updatedAt: number
  startedAt?: number | null
  finishedAt?: number | null
  /** siapa yang mengerjakan (mis. "Claude Code") */
  worker?: string | null
  error?: string | null
  /** catatan saat meminta riset ulang */
  revisionNote?: string | null
  /** id proyek yang sudah menerima hasil ini */
  forwardedTo?: string[]
  result?: ResearchResult | null
}
