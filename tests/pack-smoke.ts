/**
 * Packs Analysor exactly as `npm publish` would, installs the tarball into an
 * empty folder, and drives the installed `analysor` and `analysor-mcp` bins:
 * version, import, summary, the web UI server, and an MCP handshake.
 * Run after `npm run build`.
 */
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const FETCH_TIMEOUT_MS = 2000
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string }

function check(cond: unknown, label: string): void {
  if (!cond) throw new Error(`pack-smoke failed: ${label}`)
  console.log(`  ✓ ${label}`)
}

function packAndInstall(work: string): string {
  const out = execFileSync('npm', ['pack', '--json', '--pack-destination', work], { cwd: ROOT, encoding: 'utf8' })
  const [info] = JSON.parse(out) as { filename: string; files: { path: string }[] }[]
  const paths = info.files.map((f) => f.path)
  check(paths.includes('dist-node/analysor.js') && paths.includes('dist/index.html'), 'tarball holds the CLI bundle and web UI')
  check(!paths.some((p) => p.startsWith('src/') || p.startsWith('tests/') || p.startsWith('.agents/')), 'tarball leaves out source, tests and agent files')
  const assets = paths.filter((p) => p.startsWith('dist/') && p.endsWith('.js'))
  check(assets.length > 0 && !assets.some((p) => fs.readFileSync(path.join(ROOT, p), 'utf8').includes('Dev Inspector')), 'web UI leaves out the developer panel')
  const project = path.join(work, 'project')
  fs.mkdirSync(project)
  fs.writeFileSync(path.join(project, 'package.json'), '{"name":"pack-smoke","private":true}')
  execFileSync('npm', ['install', '--no-audit', '--no-fund', path.join(work, info.filename)], { cwd: project, stdio: 'ignore' })
  return project
}

function runCli(project: string, args: string[]): string {
  return execFileSync(path.join(project, 'node_modules', '.bin', 'analysor'), args, { cwd: project, encoding: 'utf8' })
}

/** A port the OS reports as free, so another program holding a fixed port cannot break the test. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      probe.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('no free port'))))
    })
  })
}

/** Fetch that gives up instead of waiting forever on a port that accepts but never answers. */
function fetchWithTimeout(url: string): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
}

async function checkViewServer(project: string): Promise<void> {
  const port = await freePort()
  const bin = path.join(project, 'node_modules', '.bin', 'analysor')
  const child = spawn(bin, ['view', '--port', String(port)], { cwd: project, stdio: 'ignore' })
  try {
    for (let i = 0; i < 40; i++) {
      const res = await fetchWithTimeout(`http://localhost:${port}/api/health`).catch(() => null)
      if (res?.ok) {
        const page = await (await fetchWithTimeout(`http://localhost:${port}/`)).text()
        check(page.includes('<div id="root">'), 'installed `analysor view` serves the web UI')
        return
      }
      await new Promise((r) => setTimeout(r, 250))
    }
    throw new Error('pack-smoke failed: web UI server did not start')
  } finally {
    child.kill()
  }
}

async function checkMcp(project: string): Promise<void> {
  const child = spawn(path.join(project, 'node_modules', '.bin', 'analysor-mcp'), [], { cwd: project, stdio: ['pipe', 'pipe', 'ignore'] })
  let output = ''
  child.stdout.on('data', (d: Buffer) => (output += d.toString()))
  const send = (msg: object) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
  send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pack-smoke', version: '0' } } })
  send({ method: 'notifications/initialized' })
  send({ id: 2, method: 'tools/list' })
  for (let i = 0; i < 40 && !output.includes('"id":2'); i++) await new Promise((r) => setTimeout(r, 250))
  child.kill()
  check(output.includes(`"version":"${pkg.version}"`), 'installed MCP server reports the package version')
  check(output.includes('"open_in_ui"') && output.includes('"security_scan"'), 'installed MCP server lists its tools')
}

async function main(): Promise<void> {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'analysor-pack-'))
  try {
    const project = packAndInstall(work)
    check(runCli(project, ['--version']).trim() === `analysor v${pkg.version}`, 'installed `analysor --version` matches package.json')
    fs.copyFileSync(path.join(ROOT, 'public', 'sample.har'), path.join(project, 'sample.har'))
    runCli(project, ['import', 'sample.har'])
    const summary = JSON.parse(runCli(project, ['summary', 'sample.har', '--json'])) as { total?: number }
    check((summary.total ?? 0) > 0, 'installed `analysor summary --json` reads a capture')
    await checkViewServer(project)
    await checkMcp(project)
    console.log('\n  npm package smoke test passed')
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
