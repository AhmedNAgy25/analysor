import type { NormalizedEntry, NormalizedHar } from '../../../shared/types/har'
import { displayHost } from '../../../shared/lib/url.js'

export interface Bucket {
  key: string
  count: number
  bytes: number
  time: number
}

export interface Stats {
  total: number
  totalBytes: number
  totalTime: number
  avgTime: number
  medianTime: number
  maxTime: number
  okCount: number
  errCount: number
  failed: NormalizedEntry[]
  byStatus: Bucket[]
  byMethod: Bucket[]
  byDomain: Bucket[]
  byMime: Bucket[]
  byType: Bucket[]
  byInitiator: Bucket[]
  slowest: NormalizedEntry[]
  largest: NormalizedEntry[]
}

/** Requests that never got an HTTP status: blocked, aborted or failed to connect. */
export const NO_RESPONSE = 'No response'

const statusClass = (code: number): string =>
  code > 0 ? `${Math.floor(code / 100)}xx` : NO_RESPONSE

function group(
  entries: NormalizedEntry[],
  keyFn: (e: NormalizedEntry) => string,
  limit = 12,
): Bucket[] {
  const map = new Map<string, Bucket>()
  for (const e of entries) {
    const key = keyFn(e) || '(none)'
    let b = map.get(key)
    if (!b) {
      b = { key, count: 0, bytes: 0, time: 0 }
      map.set(key, b)
    }
    b.count += 1
    b.bytes += e.transferSize
    b.time += e.time
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, limit)
}

export function computeStats(source: NormalizedHar | NormalizedEntry[]): Stats {
  const entries = Array.isArray(source) ? source : source.entries
  const total = entries.length
  let totalBytes = 0
  let totalTime = 0
  let maxTime = 0
  const failed: NormalizedEntry[] = []
  for (const e of entries) {
    totalBytes += e.transferSize
    totalTime += e.time
    if (e.time > maxTime) maxTime = e.time
    if (e.status >= 400 || e.error) failed.push(e)
  }
  // A 2xx response that ended in a network error (e.g. net::ERR_ABORTED) is
  // counted as failed, not OK, so okCount and errCount never overlap.
  const okCount = entries.filter((e) => e.status >= 200 && e.status < 300 && !e.error).length
  const sortedTimes = entries.map((e) => e.time).sort((a, b) => a - b)
  const medianTime = sortedTimes.length
    ? (sortedTimes[Math.floor((sortedTimes.length - 1) / 2)] +
        sortedTimes[Math.ceil((sortedTimes.length - 1) / 2)]) /
      2
    : 0
  const slowest = [...entries].sort((a, b) => b.time - a.time).slice(0, 10)
  const largest = [...entries].sort((a, b) => b.transferSize - a.transferSize).slice(0, 10)
  return {
    total,
    totalBytes,
    totalTime,
    avgTime: total ? totalTime / total : 0,
    medianTime,
    maxTime,
    okCount,
    errCount: failed.length,
    failed,
    byStatus: group(entries, (e) => statusClass(e.status), 8),
    byMethod: group(entries, (e) => e.method, 8),
    byDomain: group(entries, (e) => displayHost(e.url), 10),
    byMime: group(entries, (e) => e.mimeType || 'unknown', 10),
    byType: group(entries, (e) => e.resourceType, 10),
    byInitiator: group(entries, (e) => e.initiatorType || 'unknown', 8),
    slowest,
    largest,
  }
}

export type { FilterState } from '../../../shared/lib/filter'
export { DEFAULT_FILTER, filterEntries } from '../../../shared/lib/filter'


