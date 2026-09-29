import { describe, it, expect } from 'vitest'
import { computeRoi } from '../../src/features/summary/lib/roi'
import type { NormalizedHar, NormalizedEntry } from '../../src/shared/types/har'
import { makeEntry } from './helpers'

function makeMockHar(entries: NormalizedEntry[]): NormalizedHar {
  return {
    fileName: 'test.har',
    fileSize: 1000,
    creator: { name: 'test', version: '1.0' },
    version: '1.2',
    pages: [],
    entries,
    startTime: 0,
    endTime: entries.reduce((max, e) => Math.max(max, e.startedAt + e.time), 0),
    raw: {} as never,
  }
}

describe('ROI Engine (computeRoi)', () => {
  it('handles empty entries gracefully', () => {
    const har = makeMockHar([])
    const result = computeRoi(har)
    expect(result.totalPageDurationMs).toBe(0)
    expect(result.topRoiTargets).toEqual([])
    expect(result.quickWins.length).toBeGreaterThan(0)
  })

  it('ranks a 22-second bottleneck as #1 with high ROI score (>80)', () => {
    // 20 normal requests between 100ms and 500ms
    const entries: NormalizedEntry[] = []
    for (let i = 0; i < 20; i++) {
      entries.push(
        makeEntry({
          index: i,
          url: {
            protocol: 'https',
            host: 'api.example.com',
            port: '',
            pathname: `/fast-${i}`,
            search: '',
            full: `https://api.example.com/fast-${i}`,
          },
          time: 200 + i * 10,
          timings: { blocked: 5, dns: 10, ssl: 20, connect: 15, send: 5, wait: 100, receive: 40 },
          transferSize: 5000,
        }),
      )
    }

    // 1 massive outlier (22 seconds)
    const outlier = makeEntry({
      index: 20,
      method: 'POST',
      url: {
        protocol: 'https',
        host: 'api.example.com',
        port: '',
        pathname: '/analytics/export',
        search: '',
        full: 'https://api.example.com/analytics/export',
      },
      time: 22000,
      timings: { blocked: 5, dns: 10, ssl: 20, connect: 15, send: 5, wait: 21800, receive: 145 },
      transferSize: 25000,
    })
    entries.push(outlier)

    const har = makeMockHar(entries)
    const roi = computeRoi(har)

    expect(roi.topRoiTargets.length).toBeGreaterThan(0)
    const top1 = roi.topRoiTargets[0]
    expect(top1.entryIndex).toBe(20)
    expect(top1.url).toBe('https://api.example.com/analytics/export')
    expect(top1.durationMs).toBe(22000)
    expect(top1.roiScore).toBeGreaterThan(80)
    expect(top1.category).toBe('Backend Bottleneck (Long TTFB)')
    expect(top1.potentialSavingsMs).toBeGreaterThan(20000)
    expect(roi.quickWins[0]).toContain('/analytics/export')
  })

  it('detects uncompressed assets and categorizes appropriately', () => {
    const entry = makeEntry({
      index: 0,
      mimeType: 'application/json',
      time: 500,
      transferSize: 150000, // 150 KB
      responseHeaders: [{ name: 'content-type', value: 'application/json' }], // No content-encoding
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 10, wait: 200, receive: 290 },
    })

    const har = makeMockHar([entry])
    const roi = computeRoi(har)

    expect(roi.topRoiTargets[0].category).toBe('Uncompressed Asset')
    expect(roi.quickWins.some((w) => w.includes('uncompressed'))).toBe(true)
  })

  it('detects duplicate request URLs', () => {
    const entry1 = makeEntry({
      index: 0,
      url: {
        protocol: 'https',
        host: 'api.example.com',
        port: '',
        pathname: '/user',
        search: '',
        full: 'https://api.example.com/user',
      },
      time: 300,
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 10, wait: 200, receive: 90 },
    })
    const entry2 = makeEntry({
      index: 1,
      url: {
        protocol: 'https',
        host: 'api.example.com',
        port: '',
        pathname: '/user',
        search: '',
        full: 'https://api.example.com/user',
      },
      time: 300,
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 10, wait: 200, receive: 90 },
    })

    const har = makeMockHar([entry1, entry2])
    const roi = computeRoi(har)

    expect(roi.quickWins.some((w) => w.includes('duplicate'))).toBe(true)
  })

  it('exempts long-lived WebSockets from being ranked as #1 ROI bottleneck', () => {
    const normalAppRequest = makeEntry({
      index: 0,
      url: {
        protocol: 'http',
        host: 'localhost',
        port: '3000',
        pathname: '/api/data',
        search: '',
        full: 'http://localhost:3000/api/data',
      },
      time: 500,
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 10, wait: 400, receive: 90 },
      transferSize: 5000,
    })

    const hmrWebSocket = makeEntry({
      index: 1,
      status: 101,
      url: {
        protocol: 'ws',
        host: 'localhost',
        port: '5173',
        pathname: '/',
        search: '',
        full: 'ws://localhost:5173/',
      },
      time: 60_000,
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, wait: 60_000, receive: 0 },
      transferSize: 200,
    })

    const roi = computeRoi([normalAppRequest, hmrWebSocket])
    // The WebSocket should have an ROI score of 0 and not inflate totalPageDurationMs to 60s
    expect(roi.totalPageDurationMs).toBeLessThan(1000)
    const wsTarget = roi.topRoiTargets.find((t) => t.url.includes('5173'))
    expect(wsTarget?.roiScore).toBe(0)
  })
})
