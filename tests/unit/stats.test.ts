import { describe, expect, it } from 'vitest'
import { computeStats, NO_RESPONSE } from '../../src/features/summary/lib/stats'
import { DEFAULT_FILTER, filterEntries } from '../../src/shared/lib/filter'
import { parseHar } from '../../src/features/ingest/lib/har'

const entry = (status: number, over: Record<string, unknown> = {}) => ({
  startedDateTime: '2024-01-01T00:00:00.000Z',
  time: 10,
  request: { method: 'GET', url: 'https://example.com/api', httpVersion: 'HTTP/2', headers: [], queryString: [], cookies: [], headersSize: 0, bodySize: 0 },
  response: { status, statusText: '', httpVersion: 'HTTP/2', headers: [], cookies: [], content: { size: 0, mimeType: 'application/json' }, headersSize: 0, bodySize: 0 },
  cache: {},
  timings: {},
  ...over,
})

function statsFor(...entries: Record<string, unknown>[]) {
  const har = parseHar(
    JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries } }),
    'a.har',
    100,
  )
  return computeStats(har)
}

describe('computeStats', () => {
  it('counts totals, ok and failed', () => {
    const s = statsFor(entry(200), entry(404), entry(500))
    expect(s.total).toBe(3)
    expect(s.okCount).toBe(1)
    expect(s.errCount).toBe(2)
    expect(s.totalBytes).toBe(0)
  })

  it('counts a 2xx that ended in a network error as failed, not OK', () => {
    const aborted = entry(200, { response: { ...(entry(200).response as object), _error: 'net::ERR_ABORTED' } })
    const s = statsFor(entry(200), aborted, entry(304), entry(500))
    expect(s.okCount).toBe(1)
    expect(s.errCount).toBe(2)
    // 2xx OK + failed + the 3xx response add up to the total, with no overlap.
    expect(s.okCount + s.errCount + 1).toBe(s.total)
  })

  it('computes time metrics', () => {
    const s = statsFor(entry(200, { time: 30 }), entry(200, { time: 10 }), entry(200, { time: 20 }))
    expect(s.totalTime).toBe(60)
    expect(s.avgTime).toBe(20)
    expect(s.medianTime).toBe(20)
    expect(s.maxTime).toBe(30)
  })

  it('groups by status', () => {
    const s = statsFor(entry(200), entry(204), entry(500))
    expect(s.byStatus.map((b) => b.key)).toEqual(['2xx', '5xx'])
    expect(s.byStatus[0].count).toBe(2)
  })

  it('names requests that got no status, including the -1 some recorders write', () => {
    const s = statsFor(entry(0), entry(-1))
    expect(s.byStatus.map((b) => b.key)).toEqual([NO_RESPONSE])
    expect(s.byStatus[0].count).toBe(2)
  })

  it('keeps services on different ports apart', () => {
    const at = (url: string) => entry(200, { request: { ...(entry(200).request as object), url } })
    const s = statsFor(at('http://localhost:3000/'), at('http://localhost:5000/api'))
    expect(s.byDomain.map((b) => b.key).sort()).toEqual(['localhost:3000', 'localhost:5000'])
  })
})

describe('domain filter', () => {
  const har = parseHar(
    JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'c', version: '1' },
        entries: ['http://localhost:3000/', 'http://localhost:5000/api'].map((url) =>
          entry(200, { request: { ...(entry(200).request as object), url } }),
        ),
      },
    }),
    'x.har',
    1,
  )

  it('matches a bare host on every port and a host with port exactly', () => {
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, domain: 'localhost' })).toHaveLength(2)
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, domain: 'localhost:5000' })).toHaveLength(1)
  })
})

describe('filterEntries', () => {
  const har = parseHar(
    JSON.stringify({
      log: { version: '1.2', creator: { name: 'c', version: '1' },
        entries: [entry(200), entry(404, { request: { ...(entry(200).request as object), method: 'POST', url: 'https://api.example.com/x' } })] },
    }),
    'a.har',
    100,
  )

  it('matches search terms across URL and headers', () => {
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, q: 'api.example.com' })).toHaveLength(1)
  })

  it('filters by status group', () => {
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, status: '4' })).toHaveLength(1)
  })

  it('filters by method and errorsOnly', () => {
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, method: 'POST' })).toHaveLength(1)
    expect(filterEntries(har.entries, { ...DEFAULT_FILTER, errorsOnly: true })).toHaveLength(1)
  })

  it('returns all entries with the default filter', () => {
    expect(filterEntries(har.entries, DEFAULT_FILTER)).toHaveLength(2)
  })

  it('filters by TTFB, protocol, and cacheStatus', () => {
    const harAdvanced = parseHar(
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'c', version: '1' },
          entries: [
            entry(200, { timings: { wait: 150 }, response: { status: 200, httpVersion: 'h2', headers: [], cookies: [], content: { size: 100 } } }),
            entry(304, { timings: { wait: 20 }, response: { status: 304, _transferSize: 0, httpVersion: 'HTTP/1.1', headers: [], cookies: [] } }),
          ],
        },
      }),
      'b.har',
      100,
    )
    expect(filterEntries(harAdvanced.entries, { ...DEFAULT_FILTER, minTtfbMs: '100' })).toHaveLength(1)
    expect(filterEntries(harAdvanced.entries, { ...DEFAULT_FILTER, protocol: 'h2' })).toHaveLength(1)
    expect(filterEntries(harAdvanced.entries, { ...DEFAULT_FILTER, cacheStatus: '304' })).toHaveLength(1)
  })

  it('filters by http and https scheme', () => {
    const mixed = parseHar(
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'c', version: '1' },
          entries: [
            entry(200, { request: { ...(entry(200).request as object), url: 'https://secure.example.com/a' } }),
            entry(200, { request: { ...(entry(200).request as object), url: 'http://plain.example.com/b' } }),
          ],
        },
      }),
      'c.har',
      100,
    )
    const https = filterEntries(mixed.entries, { ...DEFAULT_FILTER, protocol: 'https' })
    const http = filterEntries(mixed.entries, { ...DEFAULT_FILTER, protocol: 'http' })
    expect(https.map((e) => e.url.host)).toEqual(['secure.example.com'])
    expect(http.map((e) => e.url.host)).toEqual(['plain.example.com'])
  })

  it('filters entries by pageRef across multi-page captures', () => {
    const multiPageHar = parseHar(
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'c', version: '1' },
          pages: [
            { id: 'page_1', title: 'Step 1: Login', startedDateTime: '2024-01-01T00:00:00.000Z' },
            { id: 'page_2', title: 'Step 2: Dashboard', startedDateTime: '2024-01-01T00:01:00.000Z' },
          ],
          entries: [
            entry(200, { pageref: 'page_1', request: { method: 'POST', url: 'https://example.com/api/login', httpVersion: 'HTTP/2', headers: [], queryString: [], cookies: [], headersSize: 0, bodySize: 0 } }),
            entry(200, { pageref: 'page_2', request: { method: 'GET', url: 'https://example.com/api/user', httpVersion: 'HTTP/2', headers: [], queryString: [], cookies: [], headersSize: 0, bodySize: 0 } }),
            entry(200, { pageref: 'page_2', request: { method: 'GET', url: 'https://example.com/api/dashboard', httpVersion: 'HTTP/2', headers: [], queryString: [], cookies: [], headersSize: 0, bodySize: 0 } }),
          ],
        },
      }),
      'multipage.har',
      200,
    )
    expect(filterEntries(multiPageHar.entries, { ...DEFAULT_FILTER, pageRef: 'page_1' })).toHaveLength(1)
    expect(filterEntries(multiPageHar.entries, { ...DEFAULT_FILTER, pageRef: 'page_2' })).toHaveLength(2)
    expect(filterEntries(multiPageHar.entries, DEFAULT_FILTER)).toHaveLength(3)
  })
})

