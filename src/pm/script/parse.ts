import type { ScriptDoc, ScriptPart, ScriptScene } from './types'

const str = (v: unknown, max = 3000) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '')
const opt = (v: unknown, max = 600) => str(v, max) || undefined

function part(v: unknown): ScriptPart {
  if (typeof v === 'string') return { narration: str(v) }
  const o = (v ?? {}) as Record<string, unknown>
  return { narration: str(o.narration ?? o.narasi ?? o.text), onScreen: opt(o.onScreen ?? o.teks_layar), visual: opt(o.visual) }
}

/** ambil objek JSON dari jawaban Claude (boleh dibungkus ```json … ``` atau ada teks di sekitarnya) */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1] : text
  const a = body.indexOf('{')
  const b = body.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    return JSON.parse(body.slice(a, b + 1))
  } catch {
    return null
  }
}

/** normalisasi & validasi naskah (data dari AI/DB = tidak dipercaya). null bila tidak lengkap. */
export function normalizeScript(raw: unknown): ScriptDoc | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const scenes: ScriptScene[] = (Array.isArray(r.scenes) ? r.scenes : [])
    .slice(0, 40)
    .map((s, i) => {
      const o = (s ?? {}) as Record<string, unknown>
      return { title: str(o.title, 120) || `Adegan ${i + 1}`, narration: str(o.narration ?? o.narasi), onScreen: opt(o.onScreen), visual: opt(o.visual), transition: opt(o.transition ?? o.transisi, 400) }
    })
    .filter((s) => s.narration)
  const doc: ScriptDoc = {
    title: str(r.title, 160) || 'Tanpa judul',
    hook: part(r.hook),
    scenes,
    climax: part(r.climax),
    closing: part(r.closing),
    cta: part(r.cta),
    factsUsed: (Array.isArray(r.factsUsed) ? r.factsUsed : []).map((f) => str(f, 400)).filter(Boolean).slice(0, 30),
  }
  if (!doc.hook.narration || !doc.scenes.length || !doc.cta.narration) return null
  return doc
}

export const parseScript = (text: string) => normalizeScript(extractJson(text))
