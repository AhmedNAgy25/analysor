import type { NormalizedEntry, NormalizedHar } from './har'
import { formatBytes, formatMs } from './format'

export type RoiCategory =
  | 'Backend Bottleneck (Long TTFB)'
  | 'Slow Network Transfer'
  | 'Oversized Payload'
  | 'Uncompressed Asset'
  | 'Redundant Duplicate'
  | 'Mixed (Multiple Issues)'

export interface RoiTarget {
  rank: number
  entryIndex: number
  url: string
  method: string
  status: number
  durationMs: number
  transferSize: number
  ttfbMs: number
  timeSharePercent: number
  roiScore: number
  category: RoiCategory
  potentialSavingsMs: number
  potentialSavingsPercent: number
  recommendation: string
}

export interface RoiAnalysis {
  totalPageDurationMs: number
  medianDurationMs: number
  topRoiTargets: RoiTarget[]
  quickWins: string[]
  cumulativeSavingsMs: number
  cumulativeSavingsPercent: number
}

function isTextMime(mime: string): boolean {
  const m = mime.toLowerCase()
  return (
    m.includes('json') ||
    m.includes('javascript') ||
    m.includes('css') ||
    m.includes('html') ||
    m.includes('text') ||
    m.includes('xml') ||
    m.includes('svg')
  )
}

function hasCompressionHeader(e: NormalizedEntry): boolean {
  const h = e.responseHeaders.find((header) => header.name.toLowerCase() === 'content-encoding')
  if (!h) return false
  const val = h.value.toLowerCase()
  return val.includes('gzip') || val.includes('br') || val.includes('zstd') || val.includes('deflate')
}

export interface RoiOptions {
  weights?: Partial<{
    duration: number
    ttfb: number
    payload: number
    timeShare: number
    compression: number
    duplicate: number
  }>
  thresholds?: Partial<{
    ttfbRatio: number
    ttfbMs: number
    payloadBytes: number
  }>
}

const DEFAULT_WEIGHTS = {
  duration: 0.4,
  ttfb: 0.25,
  payload: 0.15,
  timeShare: 0.1,
  compression: 0.05,
  duplicate: 0.05,
}

const DEFAULT_THRESHOLDS = {
  ttfbRatio: 0.6,
  ttfbMs: 500,
  payloadBytes: 1_000_000,
}

export function computeRoi(har: NormalizedHar, options: RoiOptions = {}): RoiAnalysis {
  const entries = har.entries
  if (!entries || entries.length === 0) {
    return {
      totalPageDurationMs: 0,
      medianDurationMs: 0,
      topRoiTargets: [],
      quickWins: ['No network requests recorded in this archive.'],
      cumulativeSavingsMs: 0,
      cumulativeSavingsPercent: 0,
    }
  }

  // Calculate total span duration (max end - min start or sum of times)
  const starts = entries.filter((e) => e.startedAt > 0).map((e) => e.startedAt)
  const ends = entries.filter((e) => e.startedAt > 0).map((e) => e.startedAt + e.time)
  const totalSpan = starts.length && ends.length ? Math.max(...ends) - Math.min(...starts) : 0
  const sumDuration = entries.reduce((acc, e) => acc + e.time, 0)
  const totalPageDurationMs = Math.max(totalSpan, sumDuration, 1)

  // Compute median duration
  const sortedTimes = entries.map((e) => e.time).sort((a, b) => a - b)
  const medianDurationMs =
    sortedTimes.length > 0
      ? (sortedTimes[Math.floor((sortedTimes.length - 1) / 2)] +
          sortedTimes[Math.ceil((sortedTimes.length - 1) / 2)]) /
        2
      : 0

  // Count URL frequency for duplicate detection
  const urlCountMap = new Map<string, number>()
  for (const e of entries) {
    const key = `${e.method} ${e.url.full}`
    urlCountMap.set(key, (urlCountMap.get(key) || 0) + 1)
  }

  const weights = { ...DEFAULT_WEIGHTS, ...options.weights }
  const thresholds = { ...DEFAULT_THRESHOLDS, ...options.thresholds }

  const rawTargets: Omit<RoiTarget, 'rank'>[] = []

  for (const e of entries) {
    const time = Math.max(0, e.time)
    const ttfb = Math.max(0, e.timings.wait)
    const transferSize = Math.max(0, e.transferSize)
    const timeShare = (time / totalPageDurationMs) * 100

    // 1. Duration outlier score (relative to median)
    const medianBase = Math.max(medianDurationMs, 50)
    let durationOutlierScore = Math.min(100, (time / medianBase) * 10)
    if (time >= 20000) {
      durationOutlierScore = Math.min(100, durationOutlierScore * 3.0)
    } else if (time >= 10000) {
      durationOutlierScore = Math.min(100, durationOutlierScore * 2.0)
    } else if (time >= 5000) {
      durationOutlierScore = Math.min(100, durationOutlierScore * 1.5)
    }

    // 2. TTFB stall score (proportion of time spent waiting on server, 0-100)
    const ttfbRatio = time > 0 ? ttfb / time : 0
    const ttfbStallScore = ttfbRatio * 100

    // 3. Payload bloat score (penalize transfers over 500KB, 0-100)
    const payloadBloatScore = transferSize >= 500_000 ? Math.min(100, (transferSize / 500_000) * 50) : 0

    // 4. Compression miss score (uncompressed text over 10KB, 0-100)
    const compressionMiss = isTextMime(e.mimeType) && transferSize >= 10_000 && !hasCompressionHeader(e) && e.status === 200
    const compressionMissScore = compressionMiss ? 100 : 0

    // 5. Redundant duplicate score (0-100)
    const isDuplicate = (urlCountMap.get(`${e.method} ${e.url.full}`) || 0) > 1
    const duplicateScore = isDuplicate ? 100 : 0

    // Outlier urgency bonus for requests >= 5s or > 10x median
    let outlierBonus = 0
    if (time >= 20000) outlierBonus = 25
    else if (time >= 10000) outlierBonus = 15
    else if (time >= 5000) outlierBonus = 10

    // Composite ROI Score (0–100) — weights configurable
    const compositeScore = Math.min(
      100,
      durationOutlierScore * weights.duration +
        ttfbStallScore * weights.ttfb +
        payloadBloatScore * weights.payload +
        timeShare * weights.timeShare +
        compressionMissScore * weights.compression +
        duplicateScore * weights.duplicate +
        outlierBonus,
    )

    const roiScore = Math.round(compositeScore * 10) / 10

    // Categorization — thresholds configurable
    const issues: string[] = []
    if (ttfbRatio >= thresholds.ttfbRatio && ttfb >= thresholds.ttfbMs) issues.push('ttfb')
    if (transferSize >= thresholds.payloadBytes) issues.push('payload')
    if (compressionMiss) issues.push('compression')
    if (isDuplicate) issues.push('duplicate')
    if (time > medianBase * 4 && time - ttfb > 1000) issues.push('transfer')

    let category: RoiCategory = 'Backend Bottleneck (Long TTFB)'
    let recommendation = ''

    if (issues.includes('ttfb') && (ttfbRatio >= 0.75 || ttfb >= 5000)) {
      category = 'Backend Bottleneck (Long TTFB)'
      recommendation = `Server took ${formatMs(ttfb)} (${Math.round(ttfbRatio * 100)}% of total request time) to respond. Optimize database queries or add server caching.`
    } else if (issues.length > 1) {
      category = 'Mixed (Multiple Issues)'
      recommendation = `Request has multiple bottlenecks: high server wait (${formatMs(ttfb)}) and large size (${formatBytes(transferSize)}).`
    } else if (issues.includes('ttfb')) {
      category = 'Backend Bottleneck (Long TTFB)'
      recommendation = `Server took ${formatMs(ttfb)} (${Math.round(ttfbRatio * 100)}% of total request time) to respond. Optimize database queries or add server caching.`
    } else if (issues.includes('compression')) {
      category = 'Uncompressed Asset'
      recommendation = `Text resource (${formatBytes(transferSize)}) is uncompressed. Enable gzip or brotli compression to save ~70% bandwidth.`
    } else if (issues.includes('payload')) {
      category = 'Oversized Payload'
      recommendation = `Asset transfers ${formatBytes(transferSize)}. Compress images, minify payloads, or lazy-load.`
    } else if (issues.includes('duplicate')) {
      category = 'Redundant Duplicate'
      recommendation = `Identical URL fetched multiple times. Cache response or deduplicate client-side requests.`
    } else if (issues.includes('transfer')) {
      category = 'Slow Network Transfer'
      recommendation = `Network download took ${formatMs(time - ttfb)}. Use CDN edge caching or reduce payload size.`
    } else {
      category = time >= 1000 ? 'Backend Bottleneck (Long TTFB)' : 'Slow Network Transfer'
      recommendation = `Duration is ${formatMs(time)}. Profile backend processing and network conditions.`
    }

    const potentialSavingsMs = Math.max(0, time - medianDurationMs)
    const potentialSavingsPercent =
      totalPageDurationMs > 0 ? (potentialSavingsMs / totalPageDurationMs) * 100 : 0

    rawTargets.push({
      entryIndex: e.index,
      url: e.url.full,
      method: e.method,
      status: e.status,
      durationMs: Math.round(time),
      transferSize,
      ttfbMs: Math.round(ttfb),
      timeSharePercent: Math.round(timeShare * 10) / 10,
      roiScore,
      category,
      potentialSavingsMs: Math.round(potentialSavingsMs),
      potentialSavingsPercent: Math.round(potentialSavingsPercent * 10) / 10,
      recommendation,
    })
  }

  // Sort by ROI score descending
  rawTargets.sort((a, b) => b.roiScore - a.roiScore)

  const topRoiTargets: RoiTarget[] = rawTargets.slice(0, 20).map((t, idx) => ({
    ...t,
    rank: idx + 1,
  }))

  // Calculate cumulative potential savings of top 3 targets
  const top3 = topRoiTargets.slice(0, 3)
  const cumulativeSavingsMs = top3.reduce((sum, t) => sum + t.potentialSavingsMs, 0)
  const cumulativeSavingsPercent =
    totalPageDurationMs > 0 ? Math.min(100, Math.round((cumulativeSavingsMs / totalPageDurationMs) * 1000) / 10) : 0

  // Generate Quick Wins text
  const quickWins: string[] = []
  if (topRoiTargets.length > 0) {
    const top1 = topRoiTargets[0]
    if (top1.roiScore >= 50) {
      let pathName = top1.url
      try {
        pathName = new URL(top1.url).pathname || top1.url
      } catch {
        // Fallback to raw URL or substring
        pathName = top1.url.replace(/^https?:\/\/[^/]+/, '') || top1.url
      }
      quickWins.push(
        `Optimizing #${top1.rank} (${top1.method} ${pathName}) could reduce load duration by ~${formatMs(top1.potentialSavingsMs)} (${top1.potentialSavingsPercent}% improvement).`,
      )
    }
  }

  const uncompressedCount = rawTargets.filter((t) => t.category === 'Uncompressed Asset').length
  if (uncompressedCount > 0) {
    quickWins.push(
      `${uncompressedCount} uncompressed text asset(s) detected — enabling gzip/brotli provides immediate bandwidth savings.`,
    )
  }

  const duplicateCount = rawTargets.filter((t) => t.category === 'Redundant Duplicate').length
  if (duplicateCount > 0) {
    quickWins.push(`${duplicateCount} duplicate request(s) found — deduplicating will eliminate redundant roundtrips.`)
  }

  if (top3.length > 1 && cumulativeSavingsPercent > 20) {
    quickWins.push(
      `Fixing the top ${top3.length} targets provides up to ~${cumulativeSavingsPercent}% cumulative latency reduction.`,
    )
  }

  if (quickWins.length === 0) {
    quickWins.push('Network profile is well balanced; no extreme duration outliers detected.')
  }

  return {
    totalPageDurationMs: Math.round(totalPageDurationMs),
    medianDurationMs: Math.round(medianDurationMs),
    topRoiTargets,
    quickWins,
    cumulativeSavingsMs: Math.round(cumulativeSavingsMs),
    cumulativeSavingsPercent,
  }
}
