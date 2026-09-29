import { parseArgs, getFlagNum, hasFlag } from '../args'
import { resolveArchive } from '../storage'
import { parseHar } from '../../../features/ingest/lib/har'
import { computeRoi } from '../../../features/summary/lib/roi'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { formatMs } from '../../../shared/lib/format'
import { bold, cyan, yellow, green, printTable, roiScoreBadge, statusBadge } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const target = positional[0]

  if (!target) {
    console.error('Usage: analysor roi <archive-id | file.har> [--top <n>] [--include-noise] [--json]')
    process.exit(1)
  }

  const { id, raw } = resolveArchive(target)
  const har = parseHar(raw, id, raw.length)
  const includeNoise = hasFlag(flags, 'include-noise') || hasFlag(flags, 'raw')
  const primaryOrigin = detectPrimaryOrigin(har.entries)
  const entries = includeNoise ? har.entries : filterNoise(har.entries, {}, primaryOrigin)
  const noiseFilteredCount = har.entries.length - entries.length
  const roi = computeRoi(entries)

  const topN = getFlagNum(flags, 'top')
  const targets = topN != null ? roi.topRoiTargets.slice(0, topN) : roi.topRoiTargets

  if (hasFlag(flags, 'json')) {
    console.log(
      JSON.stringify(
        {
          ...roi,
          topRoiTargets: targets,
        },
        null,
        2,
      ),
    )
    return
  }

  const displayTargets = topN != null ? targets : targets.slice(0, 10)

  console.log(`\n  🎯 ${bold('ROI Optimization Hunter:')} ${cyan(id)}`)
  console.log(`  ─────────────────────────────────────────────────────────────`)
  console.log(`  Total Page Duration: ${bold(formatMs(roi.totalPageDurationMs))}  │  Median Request: ${bold(formatMs(roi.medianDurationMs))}`)
  if (!includeNoise && noiseFilteredCount > 0) {
    console.log(`  ${yellow(`ℹ Filtered ${noiseFilteredCount} dev noise requests (HMR, maps). Use --include-noise to view raw.`)}`)
  }
  console.log(``)

  if (displayTargets.length === 0) {
    console.log(`  No significant bottlenecks detected in this capture.\n`)
    return
  }

  const headers = ['RANK', 'ROI SCORE', 'DURATION', 'STATUS', 'CATEGORY', 'URL']
  const rows = displayTargets.map((t) => [
    `#${t.rank}`,
    roiScoreBadge(t.roiScore),
    formatMs(t.durationMs),
    statusBadge(t.status),
    yellow(t.category),
    t.url.slice(0, 50),
  ])

  printTable(headers, rows)
  console.log(``)

  // Quick wins
  console.log(`  ⚡ ${bold('Quick Wins & High-Leverage Fixes:')}`)
  for (const win of roi.quickWins) {
    console.log(`  • ${win}`)
  }

  if (roi.cumulativeSavingsPercent > 0) {
    console.log(
      `\n  ${green('★')} ${bold(`Cumulative Potential Savings:`)} ~${roi.cumulativeSavingsPercent.toFixed(1)}% total duration reduction (${formatMs(roi.cumulativeSavingsMs)})\n`,
    )
  } else {
    console.log(``)
  }
}
