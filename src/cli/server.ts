import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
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

export function startServer(options: ServerOptions): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${options.port}`)

        // API: Serve archive file content
        if (parsedUrl.pathname.startsWith('/api/archives/')) {
          const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace(/\.har$/, '')
          const id = path.basename(decodeURIComponent(rawId))
          const archivesDir = path.resolve(options.archivesDir)
          const harPath = path.resolve(archivesDir, `${id}.har`)

          if (harPath.startsWith(archivesDir) && fs.existsSync(harPath) && fs.statSync(harPath).isFile()) {
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Access-Control-Allow-Origin', '*')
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
          const indexPath = path.join(options.archivesDir, 'index.json')
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          if (fs.existsSync(indexPath)) {
            fs.createReadStream(indexPath).pipe(res)
          } else {
            res.end(JSON.stringify({ version: 1, archives: [] }))
          }
          return
        }

        // API: Health check
        if (parsedUrl.pathname === '/api/health') {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({ status: 'ok', version: '1.0.0' }))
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
