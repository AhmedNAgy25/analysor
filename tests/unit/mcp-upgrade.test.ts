import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { containsSecret, isSensitiveHeader, isSensitiveParam, SECRET_REGEXES } from '../../src/features/security/lib/patterns'
import { computeRoi } from '../../src/features/summary/lib/roi'
import { scanHarForSecrets } from '../../src/features/security/lib/index'
import { parseHar } from '../../src/features/ingest/lib/har'
import { ErrorCodes, classifyAndFormat, toErrorCode } from '../../src/adapters/mcp/lib/errors'
import { makeEntry } from './helpers'
import type { NormalizedHar, NormalizedEntry } from '../../src/shared/types/har'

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

describe('P1-3: Extended secret patterns', () => {
  it('detects ghp_ token', () => {
    expect(containsSecret('ghp_1234567890abcdef1234567890abcdef123456')).toBe(true)
    expect(isSensitiveParam('foo', 'ghp_1234567890abcdef1234567890abcdef123456')).toBe(true)
    expect(isSensitiveHeader('x-random', 'ghp_1234567890abcdef1234567890abcdef123456')).toBe(true)
  })

  it('detects gho_ token', () => {
    expect(containsSecret('gho_abcdef1234567890abcdef1234567890abcdef12')).toBe(true)
  })

  it('detects sk-proj openai key', () => {
    expect(containsSecret('sk-proj-abcdef1234567890abcdef1234567890')).toBe(true)
    expect(containsSecret('sk-1234567890abcdefghijklmnopqrst')).toBe(true)
  })

  it('detects AWS AKIA', () => {
    expect(containsSecret('AKIAIOSFODNN7EXAMPLE')).toBe(true)
  })

  it('detects JWT via regex', () => {
    expect(containsSecret('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.signature')).toBe(true)
  })

  it('respects [REDACTED]', () => {
    expect(containsSecret('[REDACTED]')).toBe(false)
    expect(containsSecret('Bearer [REDACTED]')).toBe(false)
    expect(isSensitiveHeader('Authorization', '[REDACTED]')).toBe(false)
  })

  it('exposes SECRET_REGEXES array', () => {
    expect(Array.isArray(SECRET_REGEXES)).toBe(true)
    expect(SECRET_REGEXES.length).toBeGreaterThanOrEqual(8)
  })
})

describe('P1-3: Scanner detects secrets via value even without keyword', () => {
  it('flags query param with ghp_ value even if name is not sensitive', () => {
    const har = parseHar(
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'test', version: '1.0' },
          entries: [
            {
              startedDateTime: '2024-01-01T00:00:00.000Z',
              time: 100,
              request: {
                method: 'GET',
                url: 'https://example.com/?foo=ghp_1234567890abcdef1234567890abcdef123456',
                httpVersion: 'HTTP/1.1',
                headers: [],
                queryString: [{ name: 'foo', value: 'ghp_1234567890abcdef1234567890abcdef123456' }],
                cookies: [],
                headersSize: 0,
                bodySize: 0,
              },
              response: {
                status: 200,
                statusText: 'OK',
                httpVersion: 'HTTP/1.1',
                headers: [],
                cookies: [],
                content: { size: 0, mimeType: 'text/html', text: '' },
                redirectURL: '',
                headersSize: 0,
                bodySize: 0,
              },
              cache: {},
              timings: { wait: 10 },
            },
          ],
        },
      }),
      'test.har',
      1000,
    )
    const scan = scanHarForSecrets(har.entries)
    expect(scan.queryTokensCount).toBeGreaterThan(0)
  })

  it('flags postData containing AKIA without keyword', () => {
    const har = parseHar(
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'test', version: '1.0' },
          entries: [
            {
              startedDateTime: '2024-01-01T00:00:00.000Z',
              time: 100,
              request: {
                method: 'POST',
                url: 'https://example.com/upload',
                httpVersion: 'HTTP/1.1',
                headers: [],
                queryString: [],
                cookies: [],
                headersSize: 0,
                bodySize: 100,
                postData: { mimeType: 'text/plain', text: 'my key is AKIAIOSFODNN7EXAMPLE leaked' },
              },
              response: {
                status: 200,
                statusText: 'OK',
                httpVersion: 'HTTP/1.1',
                headers: [],
                cookies: [],
                content: { size: 0, mimeType: 'text/plain', text: '' },
                redirectURL: '',
                headersSize: 0,
                bodySize: 0,
              },
              cache: {},
              timings: { wait: 10 },
            },
          ],
        },
      }),
      'test.har',
      1000,
    )
    const scan = scanHarForSecrets(har.entries)
    expect(scan.bodySecretsCount).toBe(1)
  })
})

describe('P1-2: ROI configurable weights and thresholds', () => {
  it('respects custom weights (payload-heavy)', () => {
    const entry = makeEntry({
      index: 0,
      time: 800,
      transferSize: 5_000_000, // 5MB
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 10, wait: 100, receive: 690 },
      mimeType: 'image/png',
    })
    const har = makeMockHar([entry])
    const defaultRoi = computeRoi(har)
    const payloadHeavy = computeRoi(har, { weights: { payload: 0.6, duration: 0.1, ttfb: 0.1, timeShare: 0.1, compression: 0.05, duplicate: 0.05 } })
    // With payload weight boosted, score should differ
    expect(payloadHeavy.topRoiTargets[0].roiScore).not.toBe(defaultRoi.topRoiTargets[0].roiScore)
  })

  it('respects custom thresholds for payload', () => {
    const entry = makeEntry({
      index: 0,
      time: 600,
      transferSize: 800_000, // 800KB < default 1M threshold
      timings: { blocked: 0, dns: 0, ssl: 0, connect: 0, send: 5, wait: 100, receive: 495 },
    })
    const har = makeMockHar([entry])
    const defaultRoi = computeRoi(har, { thresholds: { payloadBytes: 1_000_000 } })
    const strictRoi = computeRoi(har, { thresholds: { payloadBytes: 500_000 } })
    // Strict threshold should categorize as Oversized Payload or Mixed
    const strictCats = strictRoi.topRoiTargets.map((t) => t.category)
    expect(strictCats.some((c) => c.includes('Oversized') || c.includes('Mixed'))).toBe(true)
    // Default should not
    expect(defaultRoi.topRoiTargets[0].category).not.toContain('Oversized')
  })

  it('defaults unchanged when options omitted', () => {
    const entry = makeEntry({ index: 0, time: 1000, transferSize: 1000 })
    const har = makeMockHar([entry])
    const a = computeRoi(har)
    const b = computeRoi(har, {})
    expect(a.topRoiTargets[0].roiScore).toBe(b.topRoiTargets[0].roiScore)
  })
})

describe('P2-2: Error codes', () => {
  it('classifies ARCHIVE_NOT_FOUND', () => {
    expect(toErrorCode(new Error("Archive 'nope' could not be resolved"))).toBe(ErrorCodes.ARCHIVE_NOT_FOUND)
    expect(toErrorCode(new Error('Archive not found: foo'))).toBe(ErrorCodes.ARCHIVE_NOT_FOUND)
  })
  it('classifies HAR_INVALID', () => {
    expect(toErrorCode(new Error('Invalid JSON in "x": oops'))).toBe(ErrorCodes.HAR_INVALID)
    expect(classifyAndFormat(new Error('ARCHIVE_NOT_FOUND: Archive x missing'), 'Failed to get summary')).toBe(
      'ARCHIVE_NOT_FOUND: Failed to get summary: Archive x missing',
    )
    expect(toErrorCode(new Error('is not a valid HAR file (missing log.entries)'))).toBe(ErrorCodes.HAR_INVALID)
  })
  it('classifies ENTRY_NOT_FOUND', () => {
    expect(toErrorCode(new Error('Entry index 999 not found in archive'))).toBe(ErrorCodes.ENTRY_NOT_FOUND)
  })
  it('formats with code prefix', () => {
    const msg = classifyAndFormat(new Error('Archive not found: x'), 'Failed to get summary')
    expect(msg).toMatch(/^ARCHIVE_NOT_FOUND:/)
    expect(msg).toContain('Failed to get summary')
  })
})

describe('P1-1: Storage file lock does not lose updates', () => {
  it('writeIndex with lock is atomic', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'analysor-test-'))
    const origCwd = process.cwd()
    try {
      process.chdir(tmp)
      const { importArchive } = await import('../../src/adapters/cli/storage.js')
      // create a minimal HAR file
      const harPath = path.join(tmp, 'test.har')
      const harContent = JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'test', version: '1.0' },
          entries: [
            {
              startedDateTime: '2024-01-01T00:00:00.000Z',
              time: 100,
              request: { method: 'GET', url: 'https://example.com/', httpVersion: 'HTTP/1.1', headers: [], queryString: [], cookies: [], headersSize: 0, bodySize: 0 },
              response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/1.1', headers: [], cookies: [], content: { size: 0, mimeType: 'text/plain', text: '' }, redirectURL: '', headersSize: 0, bodySize: 0 },
              cache: {},
              timings: { wait: 10 },
            },
          ],
        },
      })
      fs.writeFileSync(harPath, harContent, 'utf-8')
      const m1 = importArchive(harPath, ['a'])
      const m2 = importArchive(harPath, ['b'])
      expect(m1.id).not.toBe(m2.id)
      // lock file should be cleaned
      const lockPath = path.join(tmp, '.analysor', 'archives', 'index.json.lock')
      expect(fs.existsSync(lockPath)).toBe(false)
    } finally {
      process.chdir(origCwd)
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
