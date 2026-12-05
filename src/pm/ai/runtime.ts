/**
 * Akses ke runtime artifact Claude (`window.claude.use`). Di luar claude.ai (mis. `npm run dev`)
 * objek ini tidak ada → semua kapabilitas `null` dan fitur terkait ditandai tidak tersedia.
 */
type ClaudeGlobal = { use: (name: string) => Promise<unknown> }

const memo = new Map<string, Promise<unknown>>()

export function hasClaudeRuntime(): boolean {
  const c = (window as unknown as { claude?: ClaudeGlobal }).claude
  return !!c && typeof c.use === 'function'
}

export function claudeUse<T>(name: string): Promise<T | null> {
  if (!hasClaudeRuntime()) return Promise.resolve(null)
  let p = memo.get(name)
  if (!p) {
    const c = (window as unknown as { claude: ClaudeGlobal }).claude
    p = c.use(name).then((v) => v ?? null, () => null)
    memo.set(name, p)
  }
  return p as Promise<T | null>
}
