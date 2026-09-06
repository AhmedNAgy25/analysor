import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

function archiveApiPlugin(): Plugin {
  return {
    name: 'analysor-archive-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlStr = req.url || '/'
        const parsedUrl = new URL(urlStr, 'http://127.0.0.1:5176')

        if (parsedUrl.pathname.startsWith('/api/archives/')) {
          const rawId = parsedUrl.pathname.replace('/api/archives/', '').replace(/\.har$/, '')
          const id = path.basename(decodeURIComponent(rawId))
          const archivesDir = path.resolve(process.cwd(), '.analysor', 'archives')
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

        if (parsedUrl.pathname === '/api/archive-list') {
          const indexPath = path.join(process.cwd(), '.analysor', 'archives', 'index.json')
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          if (fs.existsSync(indexPath)) {
            fs.createReadStream(indexPath).pipe(res)
          } else {
            res.end(JSON.stringify({ version: 1, archives: [] }))
          }
          return
        }

        if (parsedUrl.pathname === '/api/health') {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({ status: 'ok', version: '1.0.0' }))
          return
        }

        next()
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
