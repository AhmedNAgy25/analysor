import type { NormalizedEntry } from '../types/har'
import { displayHost } from './url.js'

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
  return entries.filter(entryMatcher(f))
}

/** Reads the filter once and returns the check for a single entry. */
export function entryMatcher(f: FilterState): (e: NormalizedEntry) => boolean {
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

  return (e) => {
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
    // `localhost` matches every port; `localhost:5000` only that one
    if (f.domain && e.url.host !== f.domain && displayHost(e.url) !== f.domain) return false
    if (f.initiator && e.initiatorType !== f.initiator) return false
    if (Number.isFinite(minBytes) && e.transferSize < minBytes) return false
    if (Number.isFinite(maxTimeMs) && e.time > maxTimeMs) return false
    if (Number.isFinite(minTtfbMs) && e.timings.wait < minTtfbMs) return false

    if (f.protocol) {
      const httpVer = (e.raw.response?.httpVersion || e.raw.request?.httpVersion || '').toLowerCase()
      if (f.protocol === 'h2' && !httpVer.includes('h2') && !httpVer.includes('2')) return false
      if (f.protocol === 'h3' && !httpVer.includes('h3') && !httpVer.includes('3')) return false
      if (f.protocol === 'http/1.1' && !httpVer.includes('1.1')) return false
      // `splitUrl` stores the scheme without the trailing colon.
      if (f.protocol === 'https' && e.url.protocol !== 'https') return false
      if (f.protocol === 'http' && e.url.protocol !== 'http') return false
    }

    if (f.cacheStatus) {
      const failed = e.status === 0 || Boolean(e.error)
      if (f.cacheStatus === 'hit' && (failed || (e.transferSize > 0 && e.status !== 304))) return false
      if (f.cacheStatus === 'miss' && (failed || e.transferSize === 0 || e.status === 304)) return false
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
  }
}
