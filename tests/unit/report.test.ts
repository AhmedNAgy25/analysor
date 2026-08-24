import { describe, expect, it } from 'vitest'
import { makeEntry } from './helpers'
import { computeStats } from '../../src/lib/stats'
import { generateExecutiveReportHtml } from '../../src/lib/report'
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
})
