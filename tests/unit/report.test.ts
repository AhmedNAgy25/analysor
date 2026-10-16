import { describe, expect, it } from 'vitest'
import { makeEntry } from './helpers'
import { computeStats } from '../../src/features/summary/lib/stats'
import { generateExecutiveReportHtml, sanitizeReportFilename } from '../../src/features/summary/lib/report'
import type { HarFile } from '../../src/store'

describe('executive report generator', () => {
  it('generates a valid HTML report with stats and scores', () => {
    const entry = makeEntry({
      index: 0,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'api.example.com',
        port: '',
        pathname: '/health',
        search: '',
        full: 'https://api.example.com/health',
      },
      time: 100,
      transferSize: 500,
      timings: { wait: 30, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const entries = [entry]
    const har = {
      fileName: 'test.har',
      fileSize: 1000,
      creator: { name: 'test', version: '1.0' },
      version: '1.2',
      pages: [],
      entries,
      startTime: 1000,
      endTime: 2000,
      raw: {} as never,
    }

    const stats = computeStats(har)

    const mockFile: HarFile = {
      id: 'f1',
      name: 'test.har',
      size: 1000,
      har,
      stats,
      parseMs: 10,
    }

    const html = generateExecutiveReportHtml(mockFile)
    expect(html).toContain('Analysor Executive Report')
    expect(html).toContain('test.har')
    expect(html).toContain('Score:')
    expect(html).toContain('GET')
    expect(html).toContain('api.example.com/health')
  })

  it('escapes attacker-controlled file names and URLs', () => {
    const evilName = 'evil"</title><script>alert(1)</script>.har'
    const entry = makeEntry({
      index: 0,
      method: 'GET"><script>alert(2)</script>',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'x.test"><img src=x onerror=alert(3)>',
        port: '',
        pathname: '/p?<script>alert(4)</script>',
        search: '',
        full: 'https://x.test/p',
      },
      time: 100,
      transferSize: 500,
      timings: { wait: 30, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const entries = [entry]
    const har = {
      fileName: evilName,
      fileSize: 1000,
      creator: { name: 'test', version: '1.0' },
      version: '1.2',
      pages: [],
      entries,
      startTime: 1000,
      endTime: 2000,
      raw: {} as never,
    }

    const stats = computeStats(har)
    const mockFile: HarFile = {
      id: 'f-evil',
      name: evilName,
      size: 1000,
      har,
      stats,
      parseMs: 10,
    }

    const html = generateExecutiveReportHtml(mockFile, mockFile)
    expect(html).not.toContain('<script>alert')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&quot;')
  })

  it('sanitizes crafted capture names into safe download filenames', () => {
    expect(sanitizeReportFilename('capture.har')).toBe('capture.executive-report.html')
    expect(sanitizeReportFilename('../../evil.har')).toBe('.._.._evil.executive-report.html')
    expect(sanitizeReportFilename('a/b\\c:d*e?f"g<h>i|j.har')).toBe(
      'a_b_c_d_e_f_g_h_i_j.executive-report.html',
    )
    expect(sanitizeReportFilename('.har')).toBe('report.executive-report.html')
  })

  it('reflects dev noise filtering by default and isolates noise artifacts', () => {
    const cleanEntry = makeEntry({
      index: 0,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'app.example.com',
        port: '',
        pathname: '/api/v1/users',
        search: '',
        full: 'https://app.example.com/api/v1/users',
      },
      time: 150,
      transferSize: 1200,
      timings: { wait: 50, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const hmrNoise = makeEntry({
      index: 1,
      method: 'GET',
      status: 101,
      url: {
        protocol: 'ws:',
        host: 'localhost',
        port: '5173',
        pathname: '/@vite/client',
        search: '',
        full: 'ws://localhost:5173/@vite/client',
      },
      time: 2000,
      transferSize: 0,
      timings: { wait: 0, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const mapNoise = makeEntry({
      index: 2,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'app.example.com',
        port: '',
        pathname: '/assets/index.js.map',
        search: '',
        full: 'https://app.example.com/assets/index.js.map',
      },
      time: 300,
      transferSize: 50000,
      timings: { wait: 20, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const entries = [cleanEntry, hmrNoise, mapNoise]
    const har = {
      fileName: 'app-capture.har',
      fileSize: 52000,
      creator: { name: 'Chrome', version: '124' },
      version: '1.2',
      pages: [],
      entries,
      startTime: 1000,
      endTime: 3000,
      raw: {} as never,
    }

    const mockFile: HarFile = {
      id: 'f-noise',
      name: 'app-capture.har',
      size: 52000,
      har,
      stats: computeStats(har),
      parseMs: 5,
    }

    // Default mode: filterDevNoise is true
    const htmlClean = generateExecutiveReportHtml(mockFile)
    expect(htmlClean).toContain('Dev-Noise Sanitized')
    expect(htmlClean).toContain('Production Traffic Mode')
    expect(htmlClean).toContain('2 dev noise requests excluded')
    // Clean KPI: Total Requests should be 1
    expect(htmlClean).toContain('<div class="kpi-val">1</div>')
    expect(htmlClean).toContain('2 noise filtered')

    // Explicit raw mode: filterDevNoise is false
    const htmlRaw = generateExecutiveReportHtml(mockFile, null, { filterDevNoise: false })
    expect(htmlRaw).toContain('Raw Unfiltered')
    expect(htmlRaw).toContain('Raw Capture Mode')
    expect(htmlRaw).toContain('All requests included without sanitation')
    // Raw KPI: Total Requests should be 3
    expect(htmlRaw).toContain('<div class="kpi-val">3</div>')
    expect(htmlRaw).toContain('All capture requests')
  })

  it('renders high-ROI optimization targets, percentiles, and security findings', () => {
    const slowEntry = makeEntry({
      index: 0,
      method: 'POST',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'api.example.com',
        port: '',
        pathname: '/heavy-query',
        search: '',
        full: 'https://api.example.com/heavy-query',
      },
      time: 1200,
      transferSize: 80000,
      timings: { wait: 1100, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
      requestHeaders: [{ name: 'Authorization', value: 'Bearer secret-jwt-token-12345' }],
    })

    const entries = [slowEntry]
    const har = {
      fileName: 'slow-api.har',
      fileSize: 80000,
      creator: { name: 'Firefox', version: '120' },
      version: '1.2',
      pages: [],
      entries,
      startTime: 1000,
      endTime: 2200,
      raw: {} as never,
    }

    const mockFile: HarFile = {
      id: 'f-slow',
      name: 'slow-api.har',
      size: 80000,
      har,
      stats: computeStats(har),
      parseMs: 8,
    }

    const html = generateExecutiveReportHtml(mockFile)
    // High-ROI section
    expect(html).toContain('High-ROI Optimization Opportunities')
    expect(html).toContain('potential savings')
    expect(html).not.toContain('<th>Bottleneck Category</th>')
    expect(html).toContain('Potential Latency Savings')
    expect(html).toContain('heavy-query')

    // Latency Percentiles profile
    expect(html).toContain('Latency Percentiles Profile')
    expect(html).toContain('p50 (Median)')
    expect(html).toContain('p95 Percentile')

    // Performance Pillars section
    expect(html).toContain('Performance Pillars Health')
    expect(html).toContain('Server Speed')
    expect(html).toContain('Reliability')

    // Security findings
    expect(html).toContain('Security & Secret Exposure Audit')
    expect(html).toContain('Authorization')
    expect(html).toContain('Bearer secret-j')
  })

  it('renders side-by-side comparison delta when compare file is provided', () => {
    const entryA = makeEntry({
      index: 0,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'api.example.com',
        port: '',
        pathname: '/data',
        search: '',
        full: 'https://api.example.com/data',
      },
      time: 100,
      transferSize: 1000,
      timings: { wait: 20, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const entryB = makeEntry({
      index: 0,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'api.example.com',
        port: '',
        pathname: '/data',
        search: '',
        full: 'https://api.example.com/data',
      },
      time: 250,
      transferSize: 5000,
      timings: { wait: 80, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const fileCurrent: HarFile = {
      id: 'f-curr',
      name: 'current.har',
      size: 1000,
      har: {
        fileName: 'current.har',
        fileSize: 1000,
        creator: { name: 'Chrome', version: '124' },
        version: '1.2',
        pages: [],
        entries: [entryA],
        startTime: 1000,
        endTime: 1100,
        raw: {} as never,
      },
      stats: computeStats([entryA]),
      parseMs: 4,
    }

    const fileBaseline: HarFile = {
      id: 'f-base',
      name: 'baseline.har',
      size: 5000,
      har: {
        fileName: 'baseline.har',
        fileSize: 5000,
        creator: { name: 'Chrome', version: '124' },
        version: '1.2',
        pages: [],
        entries: [entryB],
        startTime: 1000,
        endTime: 1250,
        raw: {} as never,
      },
      stats: computeStats([entryB]),
      parseMs: 4,
    }

    const html = generateExecutiveReportHtml(fileCurrent, fileBaseline)
    expect(html).toContain('Comparison vs baseline.har')
    expect(html).toContain('Comparative Delta')
    expect(html).toContain('Net Delta')
  })

  it('excludes persistent WebSocket/streaming connections from slowest endpoints and latency percentiles', () => {
    const wsEntry = makeEntry({
      index: 0,
      method: 'GET',
      status: 101,
      url: {
        protocol: 'ws:',
        host: 'app.example.com',
        port: '',
        pathname: '/socket.io/',
        search: '',
        full: 'ws://app.example.com/socket.io/',
      },
      time: 60000,
      transferSize: 0,
      timings: { wait: 60000, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const apiEntry = makeEntry({
      index: 1,
      method: 'GET',
      status: 200,
      url: {
        protocol: 'https:',
        host: 'app.example.com',
        port: '',
        pathname: '/api/v1/profile',
        search: '',
        full: 'https://app.example.com/api/v1/profile',
      },
      time: 250,
      transferSize: 1500,
      timings: { wait: 120, blocked: 0, dns: 0, ssl: 0, connect: 0, send: 0, receive: 0 },
    })

    const entries = [wsEntry, apiEntry]
    const har = {
      fileName: 'live-app.har',
      fileSize: 1500,
      creator: { name: 'Chrome', version: '124' },
      version: '1.2',
      pages: [],
      entries,
      startTime: 1000,
      endTime: 61000,
      raw: {} as never,
    }

    const mockFile: HarFile = {
      id: 'f-ws',
      name: 'live-app.har',
      size: 1500,
      har,
      stats: computeStats(har),
      parseMs: 5,
    }

    const html = generateExecutiveReportHtml(mockFile, null, { filterDevNoise: false })
    expect(html).toContain('Top 10 Slowest Endpoints')
    expect(html).toContain('1 persistent WebSocket/streaming socket excluded')
    expect(html).toContain('/api/v1/profile')
    expect(html).toContain('Average: <strong class="mono">250 ms</strong> · Max: <strong class="mono">250 ms</strong>')
  })
})

