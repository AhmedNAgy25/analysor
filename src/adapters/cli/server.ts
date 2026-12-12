import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import {
  deleteArchive,
  getArchivesDir,
  getStorageStats,
  importStagedUpload,
  pruneArchives,
  readIndex,
  replaceArchiveContent,
  tagArchive,
} from './storage.js'
import { isPreflightAllowed, setCors } from './cors.js'
import { PACKAGE_VERSION } from '../lib/package.js'

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.har': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export interface ServerOptions {
  port: number
  distDir: string
  archivesDir: string
}

function readJsonBody<T>(req: http.IncomingMessage, maxBytes = 250 * 1024 * 1024): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalSize = 0
    req.on('data', (chunk: Buffer) => {
      totalSize += chunk.length
      if (totalSize > maxBytes) {
        reject(new Error(`Payload exceeds maximum limit of ${maxBytes} bytes.`))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8')
        if (!text.trim()) {
          resolve({} as T)
          return
        }
        resolve(JSON.parse(text) as T)
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err instanceof Error ? err.message : String(err)}`))
      }
    })
    req.on('error', reject)
  })
}

function handleCorsPreflight(req: http.IncomingMessage, res: http.ServerResponse): void {
  if (!isPreflightAllowed(req)) {
    res.statusCode = 403
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Cross-origin requests are only allowed from loopback origins' }))
    return
  }
  setCors(req, res)
  res.statusCode = 204
  res.end()
}

/**
 * Streams a raw request body to a temp file in the archives dir, so archive
 * uploads and replacements are bounded by disk, not by memory or a body cap.
 * The staged-import/replace helpers in storage.ts consume the temp file.
 */
async function streamBodyToTempFile(req: http.IncomingMessage): Promise<string> {
  const tempPath = path.join(getArchivesDir(), `.upload-${process.pid}-${randomUUID()}.tmp`)
  try {
    await pipeline(req, fs.createWriteStream(tempPath))
  } catch (err) {
    try {
      fs.unlinkSync(tempPath)
    } catch {}
    throw err
  }
  return tempPath
}

function mutationErrorStatus(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err)
  return msg.includes('ARCHIVE_NOT_FOUND') ? 404 : 400
}

async function handleArchivesMutation(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  parsedUrl: URL,
): Promise<boolean> {
  // Prune
  if (parsedUrl.pathname === '/api/archives/prune' && req.method === 'POST') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    const body = await readJsonBody<{ keepCount?: number; maxAgeDays?: number }>(req)
    const pruned = pruneArchives(body)
    res.end(JSON.stringify({ ok: true, pruned }))
    return true
  }

  // Import/Save: raw HAR body streamed to disk; fileName/tags via query params.
  if (parsedUrl.pathname === '/api/archives' && req.method === 'POST') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    const fileName = parsedUrl.searchParams.get('fileName')
    if (!fileName) {
      res.statusCode = 400
      res.end(JSON.stringify({ error: "The 'fileName' query parameter is required" }))
      return true
    }
    try {
      const tempPath = await streamBodyToTempFile(req)
      const { meta, reused } = importStagedUpload(tempPath, fileName, parsedUrl.searchParams.getAll('tag'))
      res.statusCode = reused ? 200 : 201
      res.end(JSON.stringify({ ok: true, id: meta.id, reused, meta }))
    } catch (err) {
      if (!res.writableEnded) {
        res.statusCode = mutationErrorStatus(err)
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
      }
    }
    return true
  }

  // Replace content (e.g. after an in-place sanitize): raw HAR body streamed to disk.
  if (parsedUrl.pathname.startsWith('/api/archives/') && req.method === 'PUT') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    const rawId = parsedUrl.pathname.replace('/api/archives/', '')
    if (rawId === 'prune' || rawId.endsWith('/tags') || !rawId.trim()) {
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'Invalid archive ID' }))
      return true
    }
    const id = path.basename(decodeURIComponent(rawId))
    if (!readIndex().archives.some((a) => a.id === id)) {
      res.statusCode = 404
      res.end(JSON.stringify({ error: `ARCHIVE_NOT_FOUND: Archive not found: ${id}` }))
      return true
    }
    try {
      const tempPath = await streamBodyToTempFile(req)
      const meta = replaceArchiveContent(id, tempPath)
      res.end(JSON.stringify({ ok: true, id: meta.id, meta }))
    } catch (err) {
      if (!res.writableEnded) {
        res.statusCode = mutationErrorStatus(err)
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
      }
    }
    return true
  }

  // Tag
  if (parsedUrl.pathname.startsWith('/api/archives/') && parsedUrl.pathname.endsWith('/tags') && req.method === 'PATCH') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace('/tags', '')
    if (rawId === 'prune' || !rawId.trim()) {
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'Invalid archive ID' }))
      return true
    }
    const id = path.basename(decodeURIComponent(rawId))
    try {
      const body = await readJsonBody<{ tags: string[] }>(req)
      if (!Array.isArray(body.tags)) {
        res.statusCode = 400
        res.end(JSON.stringify({ error: "Array of 'tags' is required" }))
        return true
      }
      const meta = tagArchive(id, body.tags)
      res.end(JSON.stringify({ ok: true, meta }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      res.statusCode = msg.includes('ARCHIVE_NOT_FOUND') ? 404 : 400
      res.end(JSON.stringify({ error: msg }))
    }
    return true
  }

  // Delete
  if (parsedUrl.pathname.startsWith('/api/archives/') && req.method === 'DELETE') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace(/\.har$/, '')
    if (rawId === 'prune' || !rawId.trim()) {
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'Invalid archive ID' }))
      return true
    }
    const id = path.basename(decodeURIComponent(rawId))
    deleteArchive(id)
    res.end(JSON.stringify({ ok: true, id }))
    return true
  }

  return false
}

async function handleApiRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  parsedUrl: URL,
  options: ServerOptions,
): Promise<boolean> {
  if (parsedUrl.pathname === '/api/health') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ status: 'ok', version: PACKAGE_VERSION }))
    return true
  }

  if (parsedUrl.pathname === '/api/storage/stats' && req.method === 'GET') {
    setCors(req, res)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(getStorageStats()))
    return true
  }

  if (parsedUrl.pathname === '/api/archive-list') {
    setCors(req, res)
    const indexPath = path.join(options.archivesDir, 'index.json')
    res.setHeader('Content-Type', 'application/json')
    if (fs.existsSync(indexPath)) {
      fs.createReadStream(indexPath).pipe(res)
    } else {
      res.end(JSON.stringify({ version: 1, archives: [] }))
    }
    return true
  }

  if (await handleArchivesMutation(req, res, parsedUrl)) {
    return true
  }

  if (parsedUrl.pathname.startsWith('/api/archives/') && req.method === 'GET') {
    setCors(req, res)
    const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace(/\.har$/, '')
    const id = path.basename(decodeURIComponent(rawId))
    const archivesDir = path.resolve(options.archivesDir)
    const harPath = path.resolve(archivesDir, `${id}.har`)

    if (harPath.startsWith(archivesDir) && fs.existsSync(harPath) && fs.statSync(harPath).isFile()) {
      res.setHeader('Content-Type', 'application/json')
      fs.createReadStream(harPath).pipe(res)
    } else {
      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: `Archive '${id}' not found` }))
    }
    return true
  }

  return false
}

function handleStaticFile(res: http.ServerResponse, parsedUrl: URL, options: ServerOptions): void {
  const distDir = path.resolve(options.distDir)
  let filePath = path.resolve(distDir, '.' + parsedUrl.pathname)
  if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html')
  }

  if (!fs.existsSync(filePath)) {
    res.statusCode = 404
    res.end('Analysor UI build not found. Please run "npm run build".')
    return
  }

  const ext = path.extname(filePath)
  const mime = MIME_MAP[ext] || 'application/octet-stream'
  res.setHeader('Content-Type', mime)
  fs.createReadStream(filePath).pipe(res)
}

export function startServer(options: ServerOptions): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${options.port}`)

        if (req.method === 'OPTIONS' && parsedUrl.pathname.startsWith('/api/')) {
          handleCorsPreflight(req, res)
          return
        }

        if (parsedUrl.pathname.startsWith('/api/')) {
          const handled = await handleApiRequest(req, res, parsedUrl, options)
          if (handled) return
        }

        handleStaticFile(res, parsedUrl, options)
      } catch (err) {
        res.statusCode = 500
        res.end(`Internal Server Error: ${err instanceof Error ? err.message : String(err)}`)
      }
    })

    server.on('error', reject)
    server.listen(options.port, '127.0.0.1', () => resolve(server))
  })
}
