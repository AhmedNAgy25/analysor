import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage } from 'node:http'

import {
  importUpload,
  getStorageStats,
  pruneArchives,
  deleteArchive,
  tagArchive,
  getArchivesDir,
} from './src/adapters/cli/storage.ts'
import { isPreflightAllowed, setCors } from './src/adapters/cli/cors.ts'
import { PACKAGE_VERSION } from './src/adapters/lib/package.ts'

function readJsonBody<T>(req: IncomingMessage, maxBytes = 250 * 1024 * 1024): Promise<T> {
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

function archiveApiPlugin(): Plugin {
  return {
    name: 'analysor-archive-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const urlStr = req.url || '/'
          const parsedUrl = new URL(urlStr, 'http://127.0.0.1:5176')

        // CORS Preflight: only loopback origins may proceed cross-origin.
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
          res.end(JSON.stringify({ status: 'ok', version: PACKAGE_VERSION }))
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
            const { meta, reused } = importUpload(body.content, body.fileName, body.tags || [])
            res.statusCode = reused ? 200 : 201
            res.end(JSON.stringify({ ok: true, id: meta.id, reused, meta }))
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
          const archivesDir = path.resolve(getArchivesDir())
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
          const archivesDir = getArchivesDir()
          const indexPath = path.join(archivesDir, 'index.json')
          res.setHeader('Content-Type', 'application/json')
          if (fs.existsSync(indexPath)) {
            fs.createReadStream(indexPath).pipe(res)
          } else {
            res.end(JSON.stringify({ version: 1, archives: [] }))
          }
          return
        }

          next()
        } catch (err) {
          // Connect does not catch async middleware rejections: without this,
          // any throw leaves the response hanging and the browser reports the
          // request as failed with no status. Mirror src/cli/server.ts.
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
          }
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), archiveApiPlugin()],
  server: {
    port: 5176,
  },
  test: {
    environment: 'node',
  },
})
