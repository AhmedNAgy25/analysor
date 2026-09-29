import { parseArgs, hasFlag } from '../args'
import { resolveArchive } from '../storage'
import { parseHar } from '../../../features/ingest/lib/har'
import { computeStats } from '../../../features/summary/lib/stats'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { bold, dim, cyan, green, red, yellow, printTable, statusBadge, timingBar } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const target = positional[0]

  if (!target) {
    console.error('Usage: analysor summary <archive-id | file.har> [--include-noise] [--json]')
    process.exit(1)
  }

  const { id, raw } = resolveArchive(target)
  const har = parseHar(raw, id, raw.length)
  const includeNoise = hasFlag(flags, 'include-noise') || hasFlag(flags, 'raw')
  const primaryOrigin = detectPrimaryOrigin(har.entries)
  const entries = includeNoise ? har.entries : filterNoise(har.entries, {}, primaryOrigin)
  const noiseFilteredCount = har.entries.length - entries.length
  const stats = computeStats(entries)

  if (hasFlag(flags, 'json')) {
    console.log(JSON.stringify(stats, null, 2))
    return
  }

  console.log(`\n  ${bold('Archive Summary:')} ${cyan(id)}`)
  console.log(`  ─────────────────────────────────────────────────────────────`)
  if (!includeNoise && noiseFilteredCount > 0) {
    console.log(`  ${yellow(`ℹ Filtered ${noiseFilteredCount} dev noise requests (HMR, maps). Use --include-noise to view raw.`)}`)
  }
  console.log(`  Total Requests:   ${bold(String(stats.total))}`)
  console.log(`  Total Transferred: ${bold(formatBytes(stats.totalBytes))}`)
  console.log(`  Total Time:       ${bold(formatMs(stats.totalTime))}`)
  console.log(`  Avg Latency:      ${bold(formatMs(stats.avgTime))}`)
  console.log(`  Median Latency:   ${bold(formatMs(stats.medianTime))}`)
  console.log(`  Max Latency:      ${bold(formatMs(stats.maxTime))}`)
  console.log(
    `  Status:           ${green(`${stats.okCount} OK`)}  /  ${stats.errCount > 0 ? red(`${stats.errCount} Failed`) : dim('0 Failed')}`,
  )
  console.log(``)

  // Status breakdown
  if (stats.byStatus.length > 0) {
    console.log(`  ${bold('Status Code Breakdown:')}`)
    const statusHeaders = ['STATUS', 'COUNT', 'BYTES', 'SHARE']
    const maxCount = Math.max(...stats.byStatus.map((b) => b.count))
    const statusRows = stats.byStatus.map((b) => [
      b.key,
      String(b.count),
      formatBytes(b.bytes),
      timingBar(b.count, maxCount, 20),
    ])
    printTable(statusHeaders, statusRows)
    console.log(``)
  }

  // Domain breakdown
  if (stats.byDomain.length > 0) {
    console.log(`  ${bold('Top Domains:')}`)
    const domainHeaders = ['DOMAIN', 'REQUESTS', 'BYTES']
    const domainRows = stats.byDomain.slice(0, 5).map((b) => [b.key, String(b.count), formatBytes(b.bytes)])
    printTable(domainHeaders, domainRows)
    console.log(``)
  }

  // Slowest requests
  if (stats.slowest.length > 0) {
    console.log(`  ${bold('Top 5 Slowest Requests:')}`)
    const slowHeaders = ['STATUS', 'METHOD', 'DURATION', 'URL']
    const slowRows = stats.slowest.slice(0, 5).map((e) => [
      statusBadge(e.status),
      e.method,
      formatMs(e.time),
      e.url.full.slice(0, 55),
    ])
    printTable(slowHeaders, slowRows)
    console.log(``)
  }
}
