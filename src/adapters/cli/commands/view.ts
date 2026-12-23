import { parseArgs, getFlagNum, hasFlag } from '../args'
import { resolveArchive, getArchivesDir, ensureImported } from '../storage'
import { startServer } from '../server'
import { exec, execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { bold, dim, cyan, green } from '../formatters'
import { IS_BUNDLED, PACKAGE_ROOT } from '../../lib/package'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)

  if (hasFlag(flags, 'help') || hasFlag(flags, 'h')) {
    console.log('Usage: analysor view [archive-id | file.har] [--port <port>]')
    return
  }

  const target = positional[0]
  const port = getFlagNum(flags, 'port') || 5176

  // The web UI ships with the package, so locate it relative to this file rather
  // than the current folder; archives stay in the current folder's .analysor/.
  const distDir = path.join(PACKAGE_ROOT, 'dist')
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    // An installed package always ships dist/; only a source checkout can build it.
    if (IS_BUNDLED) throw new Error(`Web UI files are missing from ${distDir}. Reinstall analysor.`)
    console.log(`\n  ${dim('Building Analysor web assets for viewing...')}`)
    execSync('npm run build', { stdio: 'inherit', cwd: PACKAGE_ROOT })
  }

  const archivesDir = getArchivesDir()

  const archiveId = target ? resolveViewTarget(target) : undefined

  let server: Awaited<ReturnType<typeof startServer>>
  try {
    server = await startServer({ port, distDir, archivesDir })
  } catch {
    // If port in use, try next port
    const nextPort = port + 1
    server = await startServer({ port: nextPort, distDir, archivesDir })
  }

  const addr = server.address()
  const actualPort = typeof addr === 'object' && addr ? addr.port : port

  let url = `http://localhost:${actualPort}`
  if (archiveId) {
    url += `?archive=${encodeURIComponent(archiveId)}`
  }

  console.log(`\n  ${green('✓')} ${bold('Analysor Web GUI Running')}`)
  console.log(`  ──────────────────────────────────────────`)
  console.log(`  Local URL:  ${cyan(url)}`)
  if (archiveId) {
    console.log(`  Archive:    ${archiveId}`)
  }
  console.log(`  Press ${bold('Ctrl + C')} to stop the server\n`)

  // Open in browser only if --open flag is explicitly passed
  const shouldOpen =
    hasFlag(flags, 'open') && !hasFlag(flags, 'no-open') && !process.env.CI && !process.env.HEADLESS

  if (shouldOpen) {
    exec(buildOpenCommand(url), (err) => {
      if (err) {
        // Browser launch failure is non-fatal
      }
    })
  }

  // Handle termination
  process.on('SIGINT', () => {
    server.close(() => {
      process.exit(0)
    })
  })
}

/**
 * The UI loads archives from `/api/archives/<id>`, which only serves stored
 * archives. A file path is therefore imported (once) and its stored id used.
 */
function resolveViewTarget(target: string): string {
  const filePath = path.resolve(process.cwd(), target)
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    return ensureImported(filePath).id
  }
  return resolveArchive(target).id
}

/**
 * Builds the shell command to open `url` in the default browser. On Windows,
 * `start` treats its first quoted argument as a window title, so an empty title
 * `""` is required before the URL.
 */
export function buildOpenCommand(url: string, platform: NodeJS.Platform = process.platform): string {
  if (platform === 'darwin') return `open "${url}"`
  if (platform === 'win32') return `start "" "${url}"`
  return `xdg-open "${url}"`
}
