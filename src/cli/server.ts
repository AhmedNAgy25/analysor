import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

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

import {
  deleteArchive,
  getStorageStats,
  importRawArchive,
  pruneArchives,
  tagArchive,
} from './storage'
import { isPreflightAllowed, setCors } from './cors'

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

export function startServer(options: ServerOptions): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${options.port}`)

        // CORS preflight: only loopback origins may proceed cross-origin.
        if (req.method === 'OPTIONS' && parsedUrl.pathname.startsWith('/api/')) {
          if (!isPreflightAllowed(req)) {
            res.statusCode = 403
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Cross-origin requests are only allowed from loopback origins' }))
            return
          }
          setCors(req, res)
          res.statusCode = 204
          res.end()
          return
        }

        // API: Health check
        if (parsedUrl.pathname === '/api/health') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ status: 'ok', version: '1.0.0' }))
          return
        }

        // API: Storage stats
        if (parsedUrl.pathname === '/api/storage/stats' && req.method === 'GET') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          const stats = getStorageStats()
          res.end(JSON.stringify(stats))
          return
        }

        // API: Prune archives
        if (parsedUrl.pathname === '/api/archives/prune' && req.method === 'POST') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          const body = await readJsonBody<{ keepCount?: number; maxAgeDays?: number }>(req)
          const pruned = pruneArchives(body)
          res.end(JSON.stringify({ ok: true, pruned }))
          return
        }

        // API: Import/Save archive via POST
        if (parsedUrl.pathname === '/api/archives' && req.method === 'POST') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          try {
            const body = await readJsonBody<{ fileName: string; content: string; tags?: string[] }>(req)
            if (!body.content || !body.fileName) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: "Both 'fileName' and 'content' are required" }))
              return
            }
            const meta = importRawArchive(body.content, body.fileName, body.tags || [])
            res.statusCode = 201
            res.end(JSON.stringify({ ok: true, id: meta.id, meta }))
          } catch (err) {
            res.statusCode = 400
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
          }
          return
        }

        // API: Tag archive via PATCH /api/archives/:id/tags
        if (parsedUrl.pathname.startsWith('/api/archives/') && parsedUrl.pathname.endsWith('/tags') && req.method === 'PATCH') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace('/tags', '')
          if (rawId === 'prune' || !rawId.trim()) {
            res.statusCode = 400
            res.end(JSON.stringify({ error: "Invalid archive ID" }))
            return
          }
          const id = path.basename(decodeURIComponent(rawId))
          try {
            const body = await readJsonBody<{ tags: string[] }>(req)
            if (!Array.isArray(body.tags)) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: "Array of 'tags' is required" }))
              return
            }
            const meta = tagArchive(id, body.tags)
            res.end(JSON.stringify({ ok: true, meta }))
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            res.statusCode = msg.includes('ARCHIVE_NOT_FOUND') ? 404 : 400
            res.end(JSON.stringify({ error: msg }))
          }
          return
        }

        // API: Delete archive via DELETE /api/archives/:id
        if (parsedUrl.pathname.startsWith('/api/archives/') && req.method === 'DELETE') {
          setCors(req, res)
          res.setHeader('Content-Type', 'application/json')
          const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace(/\.har$/, '')
          if (rawId === 'prune' || !rawId.trim()) {
            res.statusCode = 400
            res.end(JSON.stringify({ error: "Invalid archive ID" }))
            return
          }
          const id = path.basename(decodeURIComponent(rawId))
          deleteArchive(id)
          res.end(JSON.stringify({ ok: true, id }))
          return
        }

        // API: Serve archive file content (GET)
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
          return
        }

        // API: List archives
        if (parsedUrl.pathname === '/api/archive-list') {
          setCors(req, res)
          const indexPath = path.join(options.archivesDir, 'index.json')
          res.setHeader('Content-Type', 'application/json')
          if (fs.existsSync(indexPath)) {
            fs.createReadStream(indexPath).pipe(res)
          } else {
            res.end(JSON.stringify({ version: 1, archives: [] }))
          }
          return
        }

        // Static files: serve from dist/
        const distDir = path.resolve(options.distDir)
        let filePath = path.resolve(distDir, '.' + parsedUrl.pathname)
        if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(distDir, 'index.html') // SPA fallback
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
      } catch (err) {
        res.statusCode = 500
        res.end(`Internal Server Error: ${err instanceof Error ? err.message : String(err)}`)
      }
    })

    server.on('error', (err) => {
      reject(err)
    })

    server.listen(options.port, '127.0.0.1', () => {
      resolve(server)
    })
  })
}
