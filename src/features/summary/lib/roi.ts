import type { NormalizedEntry, NormalizedHar } from '../../../shared/types/har'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { isLoopbackHost } from '../../../shared/lib/noise-filter.js'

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

function isStreamingOrWs(e: NormalizedEntry): boolean {
  return (
    e.status === 101 ||
    e.mimeType.toLowerCase().includes('event-stream') ||
    e.url.protocol === 'ws' ||
    e.url.protocol === 'wss' ||
    Boolean(e.raw?.request?.url?.startsWith('ws:')) ||
    Boolean(e.raw?.request?.url?.startsWith('wss:'))
  )
}

function calculateSpanAndMedian(entries: NormalizedEntry[]) {
  const boundedEntries = entries.filter((e) => !isStreamingOrWs(e))
  const targetEntries = boundedEntries.length > 0 ? boundedEntries : entries

  const starts = targetEntries.filter((e) => e.startedAt > 0).map((e) => e.startedAt)
  const ends = targetEntries.filter((e) => e.startedAt > 0).map((e) => e.startedAt + e.time)
  const totalSpan = starts.length && ends.length ? Math.max(...ends) - Math.min(...starts) : 0
  const maxSingleDuration = Math.max(...targetEntries.map((e) => e.time), 1)
  const totalPageDurationMs = totalSpan > 0 ? totalSpan : maxSingleDuration

  const sortedTimes = targetEntries.map((e) => e.time).sort((a, b) => a - b)
  const medianDurationMs =
    sortedTimes.length > 0
      ? (sortedTimes[Math.floor((sortedTimes.length - 1) / 2)] +
          sortedTimes[Math.ceil((sortedTimes.length - 1) / 2)]) /
        2
      : 0

  return { totalPageDurationMs, medianDurationMs }
}

function calculateDurationOutlierScore(time: number, medianBase: number): number {
  let score = Math.min(100, (time / medianBase) * 10)
  if (time >= 20000) score = Math.min(100, score * 3.0)
  else if (time >= 10000) score = Math.min(100, score * 2.0)
  else if (time >= 5000) score = Math.min(100, score * 1.5)
  return score
}

function categorizeEntry(
  e: NormalizedEntry,
  issues: string[],
  ttfb: number,
  ttfbRatio: number,
  transferSize: number,
  time: number,
): { category: RoiCategory; recommendation: string } {
  const pathname = (e.url.pathname || '').toLowerCase()
  const mime = (e.mimeType || '').toLowerCase()
  const isLoopback = isLoopbackHost(e.url.host)
  const isStylesheet =
    e.resourceType === 'stylesheet' ||
    mime.includes('css') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.scss') ||
    pathname.endsWith('.sass') ||
    pathname.endsWith('.less')
  const isScript =
    e.resourceType === 'script' ||
    mime.includes('javascript') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.mjs') ||
    pathname.endsWith('.ts') ||
    pathname.endsWith('.tsx')
  const isMedia =
    e.resourceType === 'image' ||
    e.resourceType === 'font' ||
    e.resourceType === 'media' ||
    mime.includes('image') ||
    mime.includes('font') ||
    mime.includes('audio') ||
    mime.includes('video')
  const isDocument = e.resourceType === 'document' || mime.includes('html')
  const isApi =
    e.resourceType === 'fetch' ||
    e.resourceType === 'xhr' ||
    mime.includes('json') ||
    mime.includes('xml') ||
    pathname.includes('/api/') ||
    pathname.includes('/v1/') ||
    pathname.includes('/v2/')
  const isPollingOrRealtime =
    pathname.includes('socket.io') ||
    pathname.includes('/events') ||
    (e.url.search || '').includes('transport=polling')

  const isDominantTtfb = issues.includes('ttfb') && (ttfbRatio >= 0.75 || ttfb >= 5000)

  if (isDominantTtfb || (issues.includes('ttfb') && issues.length === 1)) {
    if (isPollingOrRealtime) {
      return {
        category: 'Backend Bottleneck (Long TTFB)',
        recommendation: `Real-time polling connection held open for ${formatMs(ttfb)} waiting for server events (not an actual bottleneck). Upgrade to WebSocket to eliminate roundtrips.`,
      }
    }
    if (isStylesheet || isScript) {
      return {
        category: 'Backend Bottleneck (Long TTFB)',
        recommendation: isLoopback
          ? `Local dev server took ${formatMs(ttfb)} (${Math.round(ttfbRatio * 100)}% of time) compiling this asset on-demand. In production, pre-bundle and serve with immutable Cache-Control.`
          : `Static asset delivery delayed by ${formatMs(ttfb)} TTFB. Ensure file is deployed to a global CDN edge with long-lived Cache-Control and HTTP/2+ multiplexing.`,
      }
    }
    if (isMedia) {
      return {
        category: 'Backend Bottleneck (Long TTFB)',
        recommendation: `Media asset had ${formatMs(ttfb)} initial server wait. Check CDN cache-hit ratio, edge storage replication, or origin bucket latency.`,
      }
    }
    if (isDocument) {
      return {
        category: 'Backend Bottleneck (Long TTFB)',
        recommendation: `Server-rendered document took ${formatMs(ttfb)} TTFB. Optimize server-side rendering (SSR), template processing, or add stale-while-revalidate edge caching.`,
      }
    }
    if (isApi) {
      return {
        category: 'Backend Bottleneck (Long TTFB)',
        recommendation: `Server took ${formatMs(ttfb)} (${Math.round(ttfbRatio * 100)}% of total request time) to respond. Optimize database queries or add server caching.`,
      }
    }
    return {
      category: 'Backend Bottleneck (Long TTFB)',
      recommendation: `Server took ${formatMs(ttfb)} (${Math.round(ttfbRatio * 100)}% of total request time) to respond. Optimize server processing or add caching.`,
    }
  }

  if (issues.length > 1) {
    const parts: string[] = []
    if (issues.includes('ttfb')) parts.push(`high server wait (${formatMs(ttfb)})`)
    if (issues.includes('payload')) parts.push(`large payload (${formatBytes(transferSize)})`)
    if (issues.includes('compression')) parts.push(`uncompressed asset (${formatBytes(transferSize)})`)
    if (issues.includes('duplicate')) parts.push('redundant duplicates')
    if (issues.includes('transfer')) parts.push(`slow transfer (${formatMs(time - ttfb)})`)
    return {
      category: 'Mixed (Multiple Issues)',
      recommendation: `Request has multiple bottlenecks: ${parts.join(', ')}.`,
    }
  }

  if (issues.includes('compression')) {
    return {
      category: 'Uncompressed Asset',
      recommendation: `Text resource (${formatBytes(transferSize)}) is uncompressed. Enable gzip or brotli compression to save ~70% bandwidth.`,
    }
  }
  if (issues.includes('payload')) {
    return {
      category: 'Oversized Payload',
      recommendation: `Asset transfers ${formatBytes(transferSize)}. Compress images, minify payloads, or lazy-load.`,
    }
  }
  if (issues.includes('duplicate')) {
    return {
      category: 'Redundant Duplicate',
      recommendation: `Identical URL fetched multiple times. Cache response or deduplicate client-side requests.`,
    }
  }
  if (issues.includes('transfer')) {
    return {
      category: 'Slow Network Transfer',
      recommendation: `Network download took ${formatMs(time - ttfb)}. Use CDN edge caching or reduce payload size.`,
    }
  }
  return {
    category: time >= 1000 ? 'Backend Bottleneck (Long TTFB)' : 'Slow Network Transfer',
    recommendation: `Duration is ${formatMs(time)}. Profile backend processing and network conditions.`,
  }
}

interface EntryMetricsContext {
  totalPageDurationMs: number
  medianDurationMs: number
  urlCountMap: Map<string, number>
  weights: typeof DEFAULT_WEIGHTS
  thresholds: typeof DEFAULT_THRESHOLDS
}

function evaluateEntry(e: NormalizedEntry, ctx: EntryMetricsContext): Omit<RoiTarget, 'rank'> {
  const time = Math.max(0, e.time)
  const ttfb = Math.max(0, e.timings.wait)
  const transferSize = Math.max(0, e.transferSize)

  if (isStreamingOrWs(e)) {
    return {
      entryIndex: e.index,
      url: e.url.full,
      method: e.method,
      status: e.status,
      durationMs: time,
      transferSize,
      ttfbMs: ttfb,
      timeSharePercent: 0,
      roiScore: 0,
      category: 'Mixed (Multiple Issues)',
      potentialSavingsMs: 0,
      potentialSavingsPercent: 0,
      recommendation: 'Persistent streaming or WebSocket connection (exempt from ROI penalties).',
    }
  }

  const timeShare = (time / ctx.totalPageDurationMs) * 100
  const medianBase = Math.max(ctx.medianDurationMs, 50)

  const durationScore = calculateDurationOutlierScore(time, medianBase)
  const ttfbRatio = time > 0 ? ttfb / time : 0
  const ttfbScore = ttfbRatio * 100
  const payloadScore = transferSize >= 500_000 ? Math.min(100, (transferSize / 500_000) * 50) : 0
  const compressionMiss = isTextMime(e.mimeType) && transferSize >= 10_000 && !hasCompressionHeader(e) && e.status === 200
  const compressionScore = compressionMiss ? 100 : 0
  const isDuplicate = (ctx.urlCountMap.get(`${e.method} ${e.url.full}`) || 0) > 1
  const duplicateScore = isDuplicate ? 100 : 0

  const outlierBonus = time >= 20000 ? 25 : time >= 10000 ? 15 : time >= 5000 ? 10 : 0

  const compositeScore = Math.min(
    100,
    durationScore * ctx.weights.duration +
      ttfbScore * ctx.weights.ttfb +
      payloadScore * ctx.weights.payload +
      timeShare * ctx.weights.timeShare +
      compressionScore * ctx.weights.compression +
      duplicateScore * ctx.weights.duplicate +
      outlierBonus,
  )

  const issues: string[] = []
  if (ttfbRatio >= ctx.thresholds.ttfbRatio && ttfb >= ctx.thresholds.ttfbMs) issues.push('ttfb')
  if (transferSize >= ctx.thresholds.payloadBytes) issues.push('payload')
  if (compressionMiss) issues.push('compression')
  if (isDuplicate) issues.push('duplicate')
  if (time > medianBase * 4 && time - ttfb > 1000) issues.push('transfer')

  const { category, recommendation } = categorizeEntry(e, issues, ttfb, ttfbRatio, transferSize, time)
  const potentialSavingsMs = Math.max(0, time - ctx.medianDurationMs)
  const potentialSavingsPercent =
    time > 0 ? Math.min(100, Math.round((potentialSavingsMs / time) * 1000) / 10) : 0

  return {
    entryIndex: e.index,
    url: e.url.full,
    method: e.method,
    status: e.status,
    durationMs: Math.round(time),
    transferSize,
    ttfbMs: Math.round(ttfb),
    timeSharePercent: Math.round(timeShare * 10) / 10,
    roiScore: Math.round(compositeScore * 10) / 10,
    category,
    potentialSavingsMs: Math.round(potentialSavingsMs),
    potentialSavingsPercent,
    recommendation,
  }
}

function generateQuickWins(
  topTargets: RoiTarget[],
  rawTargets: Omit<RoiTarget, 'rank'>[],
  cumulativeSavingsMs: number,
): string[] {
  const quickWins: string[] = []
  if (topTargets.length > 0) {
    const top1 = topTargets[0]
    if (top1.roiScore >= 50) {
      let pathName = top1.url
      try {
        pathName = new URL(top1.url).pathname || top1.url
      } catch {
        pathName = top1.url.replace(/^https?:\/\/[^/]+/, '') || top1.url
      }
      quickWins.push(
        `Optimizing #${top1.rank} (${top1.method} ${pathName}) could eliminate ~${formatMs(top1.potentialSavingsMs)} (${top1.potentialSavingsPercent}% faster response).`,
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

  const top3 = topTargets.slice(0, 3)
  if (top3.length > 1 && cumulativeSavingsMs > 0) {
    quickWins.push(
      `Fixing the top ${top3.length} targets provides up to ~${formatMs(cumulativeSavingsMs)} cumulative latency reduction.`,
    )
  }

  if (quickWins.length === 0) {
    quickWins.push('Network profile is well balanced; no extreme duration outliers detected.')
  }

  return quickWins
}

export function computeRoi(
  source: NormalizedHar | NormalizedEntry[],
  options: RoiOptions = {},
): RoiAnalysis {
  const entries = Array.isArray(source) ? source : source?.entries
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

  const { totalPageDurationMs, medianDurationMs } = calculateSpanAndMedian(entries)

  const urlCountMap = new Map<string, number>()
  for (const e of entries) {
    const key = `${e.method} ${e.url.full}`
    urlCountMap.set(key, (urlCountMap.get(key) || 0) + 1)
  }

  const ctx: EntryMetricsContext = {
    totalPageDurationMs,
    medianDurationMs,
    urlCountMap,
    weights: { ...DEFAULT_WEIGHTS, ...options.weights },
    thresholds: { ...DEFAULT_THRESHOLDS, ...options.thresholds },
  }

  const rawTargets = entries.map((e) => evaluateEntry(e, ctx))
  rawTargets.sort((a, b) => b.roiScore - a.roiScore)

  const topRoiTargets: RoiTarget[] = rawTargets.slice(0, 20).map((t, idx) => ({
    ...t,
    rank: idx + 1,
  }))

  const top3 = topRoiTargets.slice(0, 3)
  const cumulativeSavingsMs = top3.reduce((sum, t) => sum + t.potentialSavingsMs, 0)
  const top3Duration = top3.reduce((sum, t) => sum + t.durationMs, 0)
  const cumulativeSavingsPercent =
    top3Duration > 0
      ? Math.min(100, Math.round((cumulativeSavingsMs / top3Duration) * 1000) / 10)
      : 0

  const quickWins = generateQuickWins(topRoiTargets, rawTargets, cumulativeSavingsMs)

  return {
    totalPageDurationMs: Math.round(totalPageDurationMs),
    medianDurationMs: Math.round(medianDurationMs),
    topRoiTargets,
    quickWins,
    cumulativeSavingsMs: Math.round(cumulativeSavingsMs),
    cumulativeSavingsPercent,
  }
}
