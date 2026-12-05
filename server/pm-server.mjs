#!/usr/bin/env node
/**
 * NEO AI STUDIO – STEP 7 · Backend REST AI Project Manager (tanpa dependensi, Node ≥ 18).
 *
 * Dipakai bila aplikasi di-hosting sendiri (di luar claude.ai). Di claude.ai aplikasi memakai
 * database cloud artifact Claude secara otomatis, server ini tidak diperlukan.
 *
 *   node server/pm-server.mjs                 → http://localhost:8787 (API + menyajikan dist/)
 *   PORT=9000 PM_DATA=/path/db.json node …    → port & lokasi database kustom (PM_DIST = folder build)
 *
 * Database: file JSON (ditulis atomik: tulis file sementara → rename), satu antrean tulis.
 * Endpoint: lihat src/pm/storage/httpApi.ts
 */
import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile, stat } from 'node:fs/promises'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 8787)
const DATA = resolve(process.env.PM_DATA || join(ROOT, 'data', 'pm-db.json'))
const DIST = resolve(process.env.PM_DIST || join(ROOT, 'dist'))
const MAX_BODY = 1_000_000
const ID = /^[A-Za-z0-9_\-.~:@+]{1,120}$/
const DEPTS = new Set(['riset', 'naskah', 'visual', 'audio', 'editing', 'publikasi'])

let db = { projects: {}, results: {}, research: {}, production: {}, posts: {}, accounts: {} }
try {
  db = { research: {}, production: {}, posts: {}, accounts: {}, ...JSON.parse(await readFile(DATA, 'utf8')) }
} catch {
  /* database baru */
}
let queue = Promise.resolve()
const persist = () =>
  (queue = queue.then(async () => {
    await mkdir(dirname(DATA), { recursive: true })
    const tmp = DATA + '.tmp'
    await writeFile(tmp, JSON.stringify(db))
    await rename(tmp, DATA)
  }))

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,PUT,DELETE,OPTIONS', 'access-control-allow-headers': 'content-type' })
  res.end(body === undefined ? '' : JSON.stringify(body))
}
const readBody = (req) =>
  new Promise((ok, fail) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) {
        fail(new Error('too_large'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => {
      try {
        ok(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        fail(new Error('bad_json'))
      }
    })
  })

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' }
async function serveStatic(req, res) {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '')
  let file = join(DIST, path)
  if (!file.startsWith(DIST)) return send(res, 403, { error: 'forbidden' })
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
  } catch {
    file = join(DIST, 'index.html')
  }
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    send(res, 404, { error: 'dist belum dibuild – jalankan npm run build' })
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  // STEP 8: permintaan & hasil riset
  const rm = url.pathname.match(/^\/api\/research(?:\/([^/]+))?\/?$/)
  if (rm) {
    if (req.method === 'OPTIONS') return send(res, 204)
    const rid = rm[1] && decodeURIComponent(rm[1])
    if (rid && !ID.test(rid)) return send(res, 400, { error: 'bad_id' })
    try {
      if (!rid && req.method === 'GET') return send(res, 200, Object.values(db.research))
      if (rid && req.method === 'PUT') {
        const r = await readBody(req)
        if (!r || r.schema !== 1 || r.id !== rid || typeof r.topic !== 'string') return send(res, 400, { error: 'bad_research' })
        db.research[rid] = r
        await persist()
        return send(res, 200, { ok: true })
      }
      if (rid && req.method === 'DELETE') {
        delete db.research[rid]
        await persist()
        return send(res, 204)
      }
      return send(res, 405, { error: 'method_not_allowed' })
    } catch (e) {
      return send(res, e.message === 'too_large' ? 413 : 400, { error: e.message })
    }
  }
  // STEP 11: pekerjaan produksi audio/video
  const xm = url.pathname.match(/^\/api\/production(?:\/([^/]+))?\/?$/)
  if (xm) {
    if (req.method === 'OPTIONS') return send(res, 204)
    const xid = xm[1] && decodeURIComponent(xm[1])
    if (xid && !ID.test(xid)) return send(res, 400, { error: 'bad_id' })
    try {
      if (!xid && req.method === 'GET') return send(res, 200, Object.values(db.production))
      if (xid && req.method === 'PUT') {
        const j = await readBody(req)
        if (!j || j.schema !== 1 || j.id !== xid || (j.kind !== 'audio' && j.kind !== 'video')) return send(res, 400, { error: 'bad_production' })
        db.production[xid] = j
        await persist()
        return send(res, 200, { ok: true })
      }
      if (xid && req.method === 'DELETE') {
        delete db.production[xid]
        await persist()
        return send(res, 204)
      }
      return send(res, 405, { error: 'method_not_allowed' })
    } catch (e) {
      return send(res, e.message === 'too_large' ? 413 : 400, { error: e.message })
    }
  }
  // STEP 12: rencana posting media sosial & akun tujuan (tidak ada password/token yang diterima)
  const sm = url.pathname.match(/^\/api\/(posts|accounts)(?:\/([^/]+))?\/?$/)
  if (sm) {
    if (req.method === 'OPTIONS') return send(res, 204)
    const col = sm[1]
    const sid = sm[2] && decodeURIComponent(sm[2])
    if (sid && !ID.test(sid)) return send(res, 400, { error: 'bad_id' })
    try {
      if (!sid && req.method === 'GET') return send(res, 200, Object.values(db[col]))
      if (sid && req.method === 'PUT') {
        const x = await readBody(req)
        const okPlatform = ['youtube', 'instagram', 'tiktok'].includes(col === 'posts' ? x?.platform : x?.id)
        const secret = /password|token|secret/i.test(Object.keys(x ?? {}).join(' '))
        if (!x || x.schema !== 1 || x.id !== sid || !okPlatform || secret) return send(res, 400, { error: 'bad_' + col })
        db[col][sid] = x
        await persist()
        return send(res, 200, { ok: true })
      }
      if (sid && req.method === 'DELETE' && col === 'posts') {
        delete db.posts[sid]
        await persist()
        return send(res, 204)
      }
      return send(res, 405, { error: 'method_not_allowed' })
    } catch (e) {
      return send(res, e.message === 'too_large' ? 413 : 400, { error: e.message })
    }
  }
  const m = url.pathname.match(/^\/api\/projects(?:\/([^/]+)(?:\/results(?:\/([^/]+))?)?)?\/?$/)
  if (req.method === 'OPTIONS') return send(res, 204)
  if (!m) return req.method === 'GET' ? serveStatic(req, res) : send(res, 404, { error: 'not_found' })
  const [, rawId, dept] = m
  const id = rawId && decodeURIComponent(rawId)
  const isResults = url.pathname.includes('/results')
  if (id && !ID.test(id)) return send(res, 400, { error: 'bad_id' })
  try {
    if (!id && req.method === 'GET') return send(res, 200, Object.values(db.projects))
    if (id && !isResults) {
      if (req.method === 'PUT') {
        const p = await readBody(req)
        if (!p || p.schema !== 1 || p.id !== id || !Array.isArray(p.tasks)) return send(res, 400, { error: 'bad_project' })
        db.projects[id] = p
        await persist()
        return send(res, 200, { ok: true })
      }
      if (req.method === 'DELETE') {
        delete db.projects[id]
        delete db.results[id]
        await persist()
        return send(res, 204)
      }
      if (req.method === 'GET') return db.projects[id] ? send(res, 200, db.projects[id]) : send(res, 404, { error: 'not_found' })
    }
    if (id && isResults) {
      if (!dept && req.method === 'GET') return send(res, 200, Object.values(db.results[id] || {}))
      if (dept && req.method === 'PUT') {
        if (!DEPTS.has(dept)) return send(res, 400, { error: 'bad_dept' })
        if (!db.projects[id]) return send(res, 404, { error: 'project_not_found' })
        const doc = await readBody(req)
        if (!doc || doc.dept !== dept || !Array.isArray(doc.versions)) return send(res, 400, { error: 'bad_result' })
        ;(db.results[id] ||= {})[dept] = doc
        await persist()
        return send(res, 200, { ok: true })
      }
    }
    send(res, 405, { error: 'method_not_allowed' })
  } catch (e) {
    send(res, e.message === 'too_large' ? 413 : 400, { error: e.message })
  }
}).listen(PORT, () => console.log(`NEO AI STUDIO · PM backend → http://localhost:${PORT}  (database: ${DATA})`))
