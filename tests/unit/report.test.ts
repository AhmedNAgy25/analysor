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
})
