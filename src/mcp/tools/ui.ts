import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { createServer } from 'node:net'
import { classifyAndFormat, ErrorCodes, formatError } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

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
    'Launches the Analysor Web GUI in the default web browser with a specific HAR archive pre-loaded for visual inspection of waterfall, metrics, and diff views.',
    {
      archive: z.string().optional().describe('Archive ID or filesystem path to pre-load in the visual UI. If omitted, opens an empty Analysor session.'),
      port: z.number().default(5176).describe('Port to serve the embedded web application on (default: 5176)'),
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

        const url = archive ? `http://localhost:${port}?archive=${encodeURIComponent(archive)}` : `http://localhost:${port}`

        if (process.env.NODE_ENV !== 'test' && process.env.ANALYSOR_TEST_MODE !== '1') {
          const { spawn } = await import('node:child_process')
          const args = ['tsx', 'bin/analysor.ts', 'view']
          if (archive) args.push(archive)
          args.push('--port', String(port))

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
