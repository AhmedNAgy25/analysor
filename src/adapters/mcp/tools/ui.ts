import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { createServer } from 'node:net'
import { classifyAndFormat, ErrorCodes, formatError } from '../lib/errors.js'
import { debug } from '../lib/logger.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureImported } from '../../cli/storage.js'

/** Repository root: src/adapters/mcp/tools → four levels up. */
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const CLI_ENTRY = path.join(PACKAGE_ROOT, 'bin', 'analysor.ts')

/** The UI can only load stored archives, so a file path is imported (once) and its id used. */
function toArchiveId(archive: string): string {
  const filePath = path.resolve(process.cwd(), archive)
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile() ? ensureImported(filePath).id : archive
}

async function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer()
    srv.once('error', () => resolve(false))
    srv.once('listening', () => {
      srv.close(() => resolve(true))
    })
    srv.listen(port, '127.0.0.1')
  })
}

export function registerUiTool(server: McpServer): void {
  server.tool(
    'open_in_ui',
    'Starts the Analysor Web GUI in the background and opens it in the default browser (unless CI/HEADLESS is set) with a stored archive pre-loaded. A file path is imported into storage first so the URL can load it. Returns the URL immediately; returns PORT_IN_USE if the port is taken. The GUI reads archives from the server working directory\'s .analysor/archives/.',
    {
      archive: z.string().optional().describe('Archive ID, or filesystem path to a HAR file (imported once), to pre-load in the visual UI. If omitted, opens an empty Analysor session.'),
      port: z.number().int().min(1024).max(65535).default(5176).describe('Port to serve the embedded web application on (1024-65535, default 5176)'),
    },
    async ({ archive, port }) => {
      try {
        debug('open_in_ui', { archive, port })
        const free = await isPortFree(port)
        if (!free) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: formatError(ErrorCodes.PORT_IN_USE, `Port ${port} is already in use. Try --port ${port + 1} or stop the process using it.`),
              },
            ],
          }
        }

        const archiveId = archive ? toArchiveId(archive) : undefined
        const url = archiveId ? `http://localhost:${port}?archive=${encodeURIComponent(archiveId)}` : `http://localhost:${port}`

        if (process.env.NODE_ENV !== 'test' && process.env.ANALYSOR_TEST_MODE !== '1') {
          const { spawn } = await import('node:child_process')
          const args = ['tsx', CLI_ENTRY, 'view']
          if (archiveId) args.push(archiveId)
          args.push('--port', String(port), '--open')

          const child = spawn('npx', args, {
            cwd: process.cwd(),
            detached: true,
            stdio: 'ignore',
          })
          child.unref()
        }

        return {
          content: [
            {
              type: 'text',
              text: `Launched Analysor Web GUI at ${url}`,
            },
          ],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to launch UI') }],
        }
      }
    },
  )
}
