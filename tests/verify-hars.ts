import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseHar } from '../src/features/ingest/lib/har'
import { computeStats } from '../src/features/summary/lib/stats'
import { filterEntries, DEFAULT_FILTER } from '../src/shared/lib/filter'

const files = ['nezuko-system.vercel.app-base.har', 'nezuko-system.vercel.app-baseEmp.har']

function resolveHar(name: string) {
  const p1 = resolve('./sample-hars', name)
  if (existsSync(p1)) return p1
  const p2 = resolve('..', name)
  if (existsSync(p2)) return p2
  return null
}

const foundAny = files.some((f) => resolveHar(f) !== null)
if (!foundAny) {
  console.log('ℹ️  Sample HAR files not found — skipping sample verification.')
  process.exit(0)
}

for (const f of files) {
  const filePath = resolveHar(f)
  if (!filePath) continue
  const text = readFileSync(filePath, 'utf8')
  const t0 = performance.now()
  const har = parseHar(text, f, text.length)
  const parseMs = Math.round(performance.now() - t0)
  const stats = computeStats(har)

  const fJson = filterEntries(har.entries, { ...DEFAULT_FILTER, type: 'application/json' })
  const fSearch = filterEntries(har.entries, { ...DEFAULT_FILTER, q: 'vercel' })

  console.log(
    `${f.padEnd(38)} entries=${String(har.entries.length).padStart(5)} parse=${String(parseMs).padStart(4)}ms ` +
      `bytes=${stats.totalBytes} time=${Math.round(stats.totalTime)}ms ` +
      `err=${stats.errCount} json=${fJson.length} search('vercel')=${fSearch.length} ` +
      `domains=${stats.byDomain.length} types=${stats.byType.length}`,
  )

  const firstJson = har.entries.find((e) => e.mimeType === 'application/json')
  if (firstJson) {
    try {
      const parsed = JSON.parse(firstJson.bodyText)
      console.log(`   sample json: ${firstJson.method} ${firstJson.status} ${firstJson.url.host}${firstJson.url.pathname} keys=${Object.keys(parsed).length}`)
    } catch {
      console.log(`   sample json: ${firstJson.method} ${firstJson.status} INVALID BODY (app falls back to raw view)`)
    }
  }
  const firstSlow = stats.slowest[0]
  console.log(`   slowest: ${firstSlow.method} ${firstSlow.url.pathname} ${firstSlow.time}ms`)
  const firstLarge = stats.largest[0]
  console.log(`   largest: ${firstLarge.method} ${firstLarge.url.pathname} ${firstLarge.transferSize}B`)
}
