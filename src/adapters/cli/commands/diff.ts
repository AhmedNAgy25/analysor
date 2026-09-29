import { parseArgs, hasFlag } from '../args'
import { resolveArchive } from '../storage'
import { parseHar } from '../../../features/ingest/lib/har'
import { computeStats } from '../../../features/summary/lib/stats'
import { filterNoise } from '../../../shared/lib/noise-filter.js'
import { diffHars } from '../../../features/compare/lib/diff'
import { formatBytes, formatMs, formatDeltaBytes, formatDeltaMs } from '../../../shared/lib/format'
import { bold, dim, cyan, green, red, yellow, printTable, statusBadge } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const baseTarget = positional[0]
  const compareTarget = positional[1]

  if (!baseTarget || !compareTarget) {
    console.error('Usage: analysor diff <baseline-archive> <current-archive> [--include-noise] [--json]')
    process.exit(1)
  }

  const baseResolved = resolveArchive(baseTarget)
  const compareResolved = resolveArchive(compareTarget)

  const harA = parseHar(baseResolved.raw, baseResolved.id, baseResolved.raw.length)
  const harB = parseHar(compareResolved.raw, compareResolved.id, compareResolved.raw.length)

  const includeNoise = hasFlag(flags, 'include-noise') || hasFlag(flags, 'raw')
  const entriesA = includeNoise ? harA.entries : filterNoise(harA.entries)
  const entriesB = includeNoise ? harB.entries : filterNoise(harB.entries)

  const statsA = computeStats(entriesA)
  const statsB = computeStats(entriesB)
  const diff = diffHars(entriesA, entriesB)

  if (hasFlag(flags, 'json')) {
    const jsonOutput = {
      baseline: { id: baseResolved.id, requests: statsA.total, bytes: statsA.totalBytes, avgTime: statsA.avgTime },
      current: { id: compareResolved.id, requests: statsB.total, bytes: statsB.totalBytes, avgTime: statsB.avgTime },
      deltas: {
        requestsDelta: statsB.total - statsA.total,
        bytesDelta: formatDeltaBytes(statsB.totalBytes - statsA.totalBytes),
        avgTimeDelta: formatDeltaMs(statsB.avgTime - statsA.avgTime),
      },
      addedCount: diff.added.length,
      removedCount: diff.removed.length,
      changedCount: diff.changed.length,
      added: diff.added,
      removed: diff.removed,
      changed: diff.changed,
    }
    console.log(JSON.stringify(jsonOutput, null, 2))
    return
  }

  const reqDelta = statsB.total - statsA.total
  const bytesDelta = statsB.totalBytes - statsA.totalBytes
  const timeDelta = statsB.avgTime - statsA.avgTime

  const reqDeltaStr = reqDelta > 0 ? red(`+${reqDelta}`) : reqDelta < 0 ? green(String(reqDelta)) : dim('0')
  const bytesDeltaStr =
    bytesDelta > 0 ? red(formatDeltaBytes(bytesDelta)) : bytesDelta < 0 ? green(formatDeltaBytes(bytesDelta)) : dim('0 B')
  const timeDeltaStr =
    timeDelta > 0 ? red(formatDeltaMs(timeDelta)) : timeDelta < 0 ? green(formatDeltaMs(timeDelta)) : dim('0 ms')

  console.log(`\n  ⚖️  ${bold('Archive Comparison (Diff):')}`)
  console.log(`  Baseline: ${cyan(baseResolved.id)}  vs  Current: ${cyan(compareResolved.id)}`)
  console.log(`  ─────────────────────────────────────────────────────────────`)
  console.log(`  Requests:     ${statsA.total} → ${statsB.total} (${reqDeltaStr})`)
  console.log(`  Transferred:  ${formatBytes(statsA.totalBytes)} → ${formatBytes(statsB.totalBytes)} (${bytesDeltaStr})`)
  console.log(`  Avg Latency:  ${formatMs(statsA.avgTime)} → ${formatMs(statsB.avgTime)} (${timeDeltaStr})`)
  console.log(
    `  Changes:      ${green(`${diff.added.length} added`)}  /  ${yellow(`${diff.changed.length} changed`)}  /  ${red(`${diff.removed.length} removed`)}`,
  )
  console.log(``)

  // Show changed requests with latency regressions
  if (diff.changed.length > 0) {
    console.log(`  ${bold('Changed Endpoints:')}`)
    const changedHeaders = ['KEY', 'STATUS', 'TIME DELTA', 'SIZE DELTA']
    const changedRows = diff.changed.slice(0, 10).map((c) => {
      const tDiff = (c.b?.time ?? 0) - (c.a?.time ?? 0)
      const sDiff = (c.b?.transferSize ?? 0) - (c.a?.transferSize ?? 0)
      const tDiffStr = tDiff > 0 ? red(formatDeltaMs(tDiff)) : tDiff < 0 ? green(formatDeltaMs(tDiff)) : dim('0 ms')
      const sDiffStr =
        sDiff > 0 ? red(formatDeltaBytes(sDiff)) : sDiff < 0 ? green(formatDeltaBytes(sDiff)) : dim('0 B')
      const statusStr =
        c.a?.status !== c.b?.status
          ? `${statusBadge(c.a?.status ?? 0)} → ${statusBadge(c.b?.status ?? 0)}`
          : statusBadge(c.b?.status ?? 0)

      return [c.key.slice(0, 50), statusStr, tDiffStr, sDiffStr]
    })
    printTable(changedHeaders, changedRows)
    console.log(``)
  }

  // Show added endpoints
  if (diff.added.length > 0) {
    console.log(`  ${bold('Added Endpoints:')}`)
    const addedHeaders = ['STATUS', 'METHOD', 'DURATION', 'URL']
    const addedRows = diff.added.slice(0, 5).map((d) => [
      statusBadge(d.b?.status ?? 0),
      d.b?.method || '',
      formatMs(d.b?.time ?? 0),
      (d.b?.url.full || d.key).slice(0, 55),
    ])
    printTable(addedHeaders, addedRows)
    console.log(``)
  }
}
