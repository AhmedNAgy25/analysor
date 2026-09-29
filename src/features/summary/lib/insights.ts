import type { NormalizedEntry } from '../../../shared/types/har'
import { isLoopbackHost } from '../../../shared/lib/noise-filter.js'

export interface PerformanceIssue {
  entryIndex: number
  method: string
  url: string
  issueType: 'high_ttfb' | 'slow_dns' | 'slow_ssl' | 'uncompressed' | 'large_payload'
  severity: 'high' | 'medium' | 'info'
  title: string
  description: string
}

export interface PerformanceInsightResult {
  score: number
  totalIssues: number
  highSeverityCount: number
  ttfbIssuesCount: number
  uncompressedCount: number
  issues: PerformanceIssue[]
}

export function analyzeHarPerformance(entries: NormalizedEntry[]): PerformanceInsightResult {
  const issues: PerformanceIssue[] = []
  let highSeverityCount = 0
  let ttfbIssuesCount = 0
  let uncompressedCount = 0

  for (const e of entries) {
    const isStreamOrWs =
      e.status === 101 ||
      e.mimeType.toLowerCase().includes('event-stream') ||
      e.url.protocol === 'ws' ||
      e.url.protocol === 'wss' ||
      e.raw.request?.url?.startsWith('ws:') ||
      e.raw.request?.url?.startsWith('wss:')

    // WebSockets and streaming connections are open-ended by design — exempt from TTFB & latency penalties
    if (isStreamOrWs) {
      continue
    }

    // 1. High TTFB check (> 300ms)
    if (e.timings.wait >= 300) {
      ttfbIssuesCount++
      const isExtreme = e.timings.wait >= 1000
      if (isExtreme) highSeverityCount++
      issues.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        issueType: 'high_ttfb',
        severity: isExtreme ? 'high' : 'medium',
        title: `High Server Wait (TTFB: ${Math.round(e.timings.wait)}ms)`,
        description: `Server took ${Math.round(e.timings.wait)}ms before sending the first byte of response.`,
      })
    }

    // 2. Slow DNS Resolution (> 50ms)
    if (e.timings.dns >= 50) {
      issues.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        issueType: 'slow_dns',
        severity: 'medium',
        title: `Slow DNS Resolution (${Math.round(e.timings.dns)}ms)`,
        description: `DNS lookup for ${e.url.host} took ${Math.round(e.timings.dns)}ms.`,
      })
    }

    // 3. Slow SSL Handshake (> 100ms)
    if (e.timings.ssl >= 100) {
      issues.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        issueType: 'slow_ssl',
        severity: 'medium',
        title: `Slow TLS / SSL Handshake (${Math.round(e.timings.ssl)}ms)`,
        description: `TLS handshake for ${e.url.host} took ${Math.round(e.timings.ssl)}ms.`,
      })
    }

    // 4. Uncompressed Text Assets (> 10KB without gzip/br)
    const isTextMime =
      e.mimeType.includes('json') ||
      e.mimeType.includes('javascript') ||
      e.mimeType.includes('css') ||
      e.mimeType.includes('html') ||
      e.mimeType.includes('text')
    
    const encodingHeader = e.responseHeaders.find((h) => h.name.toLowerCase() === 'content-encoding')?.value || ''
    const isCompressed = encodingHeader.includes('gzip') || encodingHeader.includes('br') || encodingHeader.includes('zstd')

    if (isTextMime && e.transferSize >= 10_000 && !isCompressed && e.status === 200) {
      const isLocalhost = isLoopbackHost(e.url.host)
      // On localhost, dev servers intentionally disable compression for build performance
      const severity = isLocalhost ? 'info' : 'high'
      if (!isLocalhost) highSeverityCount++
      uncompressedCount++
      issues.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        issueType: 'uncompressed',
        severity,
        title: isLocalhost
          ? `Uncompressed Dev Asset (${Math.round(e.transferSize / 1024)} KB)`
          : `Uncompressed Asset (${Math.round(e.transferSize / 1024)} KB)`,
        description: isLocalhost
          ? `Text response of ${Math.round(e.transferSize / 1024)} KB served uncompressed (standard during local dev).`
          : `Text response of ${Math.round(e.transferSize / 1024)} KB is served without gzip or brotli compression.`,
      })
    }
  }

  // Calculate overall performance score (100 - penalties)
  const mediumCount = issues.filter((i) => i.severity === 'medium').length
  const penalty = highSeverityCount * 10 + mediumCount * 2
  const score = Math.max(10, Math.min(100, 100 - penalty))

  return {
    score,
    totalIssues: issues.length,
    highSeverityCount,
    ttfbIssuesCount,
    uncompressedCount,
    issues,
  }
}
