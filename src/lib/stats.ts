import type { NormalizedEntry, NormalizedHar } from './har'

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

const GROUP_OF = (code: number): string => {
  if (code === 0) return '0'
  return `${Math.floor(code / 100)}s`
}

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

export function computeStats(har: NormalizedHar): Stats {
  const { entries } = har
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
  const okCount = entries.filter((e) => e.status >= 200 && e.status < 300).length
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
    byStatus: group(entries, (e) => GROUP_OF(e.status), 8),
    byMethod: group(entries, (e) => e.method, 8),
    byDomain: group(entries, (e) => e.url.host, 10),
    byMime: group(entries, (e) => e.mimeType || 'unknown', 10),
    byType: group(entries, (e) => e.resourceType, 10),
    byInitiator: group(entries, (e) => e.initiatorType || 'unknown', 8),
    slowest,
    largest,
  }
}

export interface FilterState {
  q: string
  status: string
  method: string
  type: string
  domain: string
  initiator: string
  minBytes: string
  maxTimeMs: string
  minTtfbMs: string
  protocol: string
  cacheStatus: string
  hasBody: boolean
  hasCookies: boolean
  errorsOnly: boolean
  pageRef: string
}

export const DEFAULT_FILTER: FilterState = {
  q: '',
  status: '',
  method: '',
  type: '',
  domain: '',
  initiator: '',
  minBytes: '',
  maxTimeMs: '',
  minTtfbMs: '',
  protocol: '',
  cacheStatus: '',
  hasBody: false,
  hasCookies: false,
  errorsOnly: false,
  pageRef: '',
}

const RE_QUOTE = /"[^"]*"|\S+/g

export function filterEntries(entries: NormalizedEntry[], f: FilterState): NormalizedEntry[] {
  const terms = f.q
    ? f.q
        .toLowerCase()
        .match(RE_QUOTE)
        ?.map((t) => t.replace(/^"|"$/g, ''))
        .filter(Boolean) ?? []
    : []
  const minBytes = parseFloat(f.minBytes)
  const maxTimeMs = parseFloat(f.maxTimeMs)
  const minTtfbMs = parseFloat(f.minTtfbMs)

  return entries.filter((e) => {
    if (f.pageRef && e.pageref !== f.pageRef) return false
    if (f.errorsOnly && !(e.status >= 400 || e.error)) return false
    if (f.status) {
      const s = String(e.status)
      if (f.status.length === 1 || f.status.toLowerCase().endsWith('xx')) {
        if (s[0] !== f.status[0]) return false
      } else if (s !== f.status) {
        return false
      }
    }
    if (f.method && e.method !== f.method) return false
    if (f.type) {
      const typeLower = f.type.toLowerCase()
      if (typeLower === 'fetch/xhr' || typeLower === 'xhr/fetch') {
        if (e.resourceType !== 'fetch' && e.resourceType !== 'xhr') return false
      } else if (e.resourceType.toLowerCase() !== typeLower && e.mimeType.toLowerCase() !== typeLower) {
        return false
      }
    }
    if (f.domain && e.url.host !== f.domain) return false
    if (f.initiator && e.initiatorType !== f.initiator) return false
    if (Number.isFinite(minBytes) && e.transferSize < minBytes) return false
    if (Number.isFinite(maxTimeMs) && e.time > maxTimeMs) return false
    if (Number.isFinite(minTtfbMs) && e.timings.wait < minTtfbMs) return false

    if (f.protocol) {
      const httpVer = (e.raw.response?.httpVersion || e.raw.request?.httpVersion || '').toLowerCase()
      if (f.protocol === 'h2' && !httpVer.includes('h2') && !httpVer.includes('2')) return false
      if (f.protocol === 'h3' && !httpVer.includes('h3') && !httpVer.includes('3')) return false
      if (f.protocol === 'http/1.1' && !httpVer.includes('1.1')) return false
      if (f.protocol === 'https' && e.url.protocol !== 'https:') return false
      if (f.protocol === 'http' && e.url.protocol !== 'http:') return false
    }

    if (f.cacheStatus) {
      if (f.cacheStatus === 'hit' && e.transferSize > 0 && e.status !== 304) return false
      if (f.cacheStatus === 'miss' && (e.transferSize === 0 || e.status === 304)) return false
      if (f.cacheStatus === '304' && e.status !== 304) return false
    }

    if (f.hasBody && !e.hasPostData && !e.bodyText) return false
    if (f.hasCookies && e.requestCookies.length === 0 && e.responseCookies.length === 0) return false

    if (terms.length) {
      const hay = [
        e.url.full,
        e.method,
        e.statusText,
        e.mimeType,
        e.serverIPAddress,
        ...e.requestHeaders.map((h) => `${h.name}: ${h.value}`),
        ...e.responseHeaders.map((h) => `${h.name}: ${h.value}`),
        ...e.queryString.map((q) => `${q.name}=${q.value}`),
        e.postDataText.slice(0, 100_000),
        e.bodyText.slice(0, 100_000),
      ]
        .join('\n')
        .toLowerCase()
      if (!terms.every((t) => hay.includes(t))) return false
    }
    return true
  })
}

