import { describe, expect, it } from 'vitest'
import { makeEntry } from './helpers'
import { analyzeHarPerformance } from '../../src/features/summary/lib/insights'

describe('performance bottleneck analyzer', () => {
  it('detects high TTFB and uncompressed large text responses', () => {
    const slowEntry = makeEntry({
      index: 0,
      status: 200,
      mimeType: 'application/json',
      transferSize: 50_000,
      timings: { wait: 1200, dns: 60, ssl: 120, connect: 10, send: 5, receive: 20, blocked: 0 },
      responseHeaders: [{ name: 'content-type', value: 'application/json' }], // missing content-encoding
    })

    const result = analyzeHarPerformance([slowEntry])

    expect(result.totalIssues).toBeGreaterThan(0)
    expect(result.ttfbIssuesCount).toBe(1)
    expect(result.uncompressedCount).toBe(1)
    expect(result.highSeverityCount).toBeGreaterThan(0)
    expect(result.score).toBeLessThan(100)
  })

  it('gives 100 score for fast, compressed entries', () => {
    const fastEntry = makeEntry({
      index: 0,
      status: 200,
      mimeType: 'application/json',
      transferSize: 5_000,
      timings: { wait: 50, dns: 5, ssl: 10, connect: 5, send: 1, receive: 5, blocked: 0 },
      responseHeaders: [{ name: 'content-encoding', value: 'br' }],
    })

    const result = analyzeHarPerformance([fastEntry])
    expect(result.totalIssues).toBe(0)
    expect(result.score).toBe(100)
  })

  it('exempts long-lived WebSockets from TTFB and latency penalties', () => {
    const wsEntry = makeEntry({
      index: 0,
      status: 101,
      mimeType: '',
      url: {
        protocol: 'ws',
        host: 'localhost',
        port: '5173',
        pathname: '/',
        search: '',
        full: 'ws://localhost:5173/',
      },
      time: 60_000,
      timings: { wait: 60_000, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0, blocked: 0 },
    })

    const result = analyzeHarPerformance([wsEntry])
    expect(result.totalIssues).toBe(0)
    expect(result.ttfbIssuesCount).toBe(0)
    expect(result.score).toBe(100)
  })

  it('treats uncompressed text assets on localhost as info severity without score penalty', () => {
    const localAsset = makeEntry({
      index: 0,
      status: 200,
      mimeType: 'application/javascript',
      transferSize: 50_000,
      url: {
        protocol: 'http',
        host: 'localhost',
        port: '3000',
        pathname: '/src/main.tsx',
        search: '',
        full: 'http://localhost:3000/src/main.tsx',
      },
      timings: { wait: 20, dns: 0, ssl: 0, connect: 0, send: 1, receive: 5, blocked: 0 },
      responseHeaders: [{ name: 'content-type', value: 'application/javascript' }], // no compression
    })

    const result = analyzeHarPerformance([localAsset])
    expect(result.uncompressedCount).toBe(1)
    expect(result.highSeverityCount).toBe(0)
    expect(result.issues[0].severity).toBe('info')
    expect(result.score).toBe(100)
  })
})
