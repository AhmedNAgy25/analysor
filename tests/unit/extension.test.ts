import { describe, it, expect } from 'vitest'
// @ts-expect-error - testing plain JS background script
import {
  formatBytes,
  parseQueryString,
  jsonToDataUrl,
  parseCookiesFromHeaders,
  buildHarEntry,
  assembleHar,
  assembleExtJson,
} from '../../extension/background.js'

describe('Chrome Extension Background Logic', () => {
  describe('formatBytes', () => {
    it('formats bytes, KB, MB, GB properly', () => {
      expect(formatBytes(0)).toBe('0 B')
      expect(formatBytes(512)).toBe('512 B')
      expect(formatBytes(1024)).toBe('1.0 KB')
      expect(formatBytes(1536)).toBe('1.5 KB')
      expect(formatBytes(1024 * 1024)).toBe('1.0 MB')
      expect(formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB')
    })

    it('handles negative or invalid values safely', () => {
      expect(formatBytes(-100)).toBe('0 B')
      expect(formatBytes(NaN)).toBe('0 B')
      expect(formatBytes(Infinity)).toBe('0 B')
    })
  })

  describe('parseQueryString', () => {
    it('parses valid URLs into name-value pairs', () => {
      const qs = parseQueryString('https://example.com/api?user=john&role=admin&empty=')
      expect(qs).toEqual([
        { name: 'user', value: 'john' },
        { name: 'role', value: 'admin' },
        { name: 'empty', value: '' },
      ])
    })

    it('handles URLs without query string gracefully', () => {
      expect(parseQueryString('https://example.com/api')).toEqual([])
    })

    it('handles invalid URLs safely without throwing', () => {
      expect(parseQueryString('not-a-valid-url')).toEqual([])
      expect(parseQueryString('')).toEqual([])
    })
  })

  describe('parseCookiesFromHeaders', () => {
    it('parses Cookie request headers', () => {
      const headers = [
        { name: 'Host', value: 'example.com' },
        { name: 'Cookie', value: 'session_id=abc123xyz; theme=dark; token=jwt.payload.sig' },
      ]
      const cookies = parseCookiesFromHeaders(headers, 'cookie')
      expect(cookies).toEqual([
        { name: 'session_id', value: 'abc123xyz' },
        { name: 'theme', value: 'dark' },
        { name: 'token', value: 'jwt.payload.sig' },
      ])
    })

    it('parses Set-Cookie response headers', () => {
      const headers = [
        { name: 'Content-Type', value: 'text/html' },
        { name: 'Set-Cookie', value: 'token=new_token; Path=/; Secure; HttpOnly' },
      ]
      const cookies = parseCookiesFromHeaders(headers, 'set-cookie')
      expect(cookies).toHaveLength(1)
      expect(cookies[0].name).toBe('token')
      expect(cookies[0].value).toBe('new_token')
    })
  })

  describe('jsonToDataUrl', () => {
    it('encodes JSON string into valid base64 data URI', () => {
      const original = JSON.stringify({ hello: 'world', count: 42, unicode: '🚀' })
      const dataUrl = jsonToDataUrl(original)
      expect(dataUrl.startsWith('data:application/json;base64,')).toBe(true)

      const base64Part = dataUrl.replace('data:application/json;base64,', '')
      const decoded = Buffer.from(base64Part, 'base64').toString('utf-8')
      expect(JSON.parse(decoded)).toEqual({ hello: 'world', count: 42, unicode: '🚀' })
    })

    it('handles large multi-kilobyte JSON strings without stack overflow', () => {
      const largeObj = { items: Array.from({ length: 1000 }, (_, i) => ({ id: i, text: `Item #${i}` })) }
      const original = JSON.stringify(largeObj)
      const dataUrl = jsonToDataUrl(original)
      expect(dataUrl.startsWith('data:application/json;base64,')).toBe(true)

      const base64Part = dataUrl.replace('data:application/json;base64,', '')
      const decoded = Buffer.from(base64Part, 'base64').toString('utf-8')
      expect(JSON.parse(decoded)).toEqual(largeObj)
    })
  })

  describe('buildHarEntry and assembleHar', () => {
    it('translates raw CDP event data into compliant HAR 1.2 entry', () => {
      const raw = {
        startedAt: 1700000000000,
        method: 'POST',
        url: 'https://api.example.com/v1/data?filter=active',
        headers: { 'content-type': 'application/json', authorization: 'Bearer xyz' },
        postData: '{"query":"test"}',
        encodedDataLength: 450,
        response: {
          status: 200,
          statusText: 'OK',
          protocol: 'h2',
          headers: { 'content-type': 'application/json' },
          timing: {
            dnsStart: 0,
            dnsEnd: 10,
            connectStart: 10,
            connectEnd: 30,
            sslStart: 20,
            sslEnd: 30,
            sendStart: 30,
            sendEnd: 35,
            receiveHeadersEnd: 85,
          },
        },
        cdpTimestamp: 100.0,
        endTimestamp: 100.12, // 120ms
        responseBody: '{"result":"success"}',
      }

      const entry = buildHarEntry(raw)
      expect(entry.request.method).toBe('POST')
      expect(entry.request.url).toBe('https://api.example.com/v1/data?filter=active')
      expect(entry.request.queryString).toEqual([{ name: 'filter', value: 'active' }])
      expect(entry.request.postData?.text).toBe('{"query":"test"}')
      expect(entry.response.status).toBe(200)
      expect(entry.response.content.text).toBe('{"result":"success"}')
      expect(entry.timings.dns).toBe(10)
      expect(entry.timings.connect).toBe(20)
      expect(entry.timings.send).toBe(5)
      expect(entry.timings.wait).toBe(50)
      expect(entry.time).toBe(120)
    })

    it.each([
      ['a new connection', { dnsStart: 200, dnsEnd: 210, connectStart: 210, connectEnd: 230, sendStart: 230, sendEnd: 231, receiveHeadersEnd: 330 }, 340],
      ['a new connection without a DNS lookup', { dnsStart: -1, dnsEnd: -1, connectStart: 200, connectEnd: 230, sendStart: 230, sendEnd: 231, receiveHeadersEnd: 330 }, 340],
      ['a reused connection', { dnsStart: -1, dnsEnd: -1, connectStart: -1, connectEnd: -1, sendStart: 200, sendEnd: 201, receiveHeadersEnd: 300 }, 310],
    ])('counts the wait for %s as blocked, not as receive', (_name, timing, total) => {
      const entry = buildHarEntry({ response: { timing }, cdpTimestamp: 100, endTimestamp: 100 + total / 1000 })
      expect(entry.time).toBe(total)
      expect(entry.timings.blocked).toBe(200)
      expect(entry.timings.wait).toBe(99)
      expect(entry.timings.receive).toBeCloseTo(10)
    })

    it('assembles a full HAR 1.2 document with pages and entries', () => {
      const rawList = [
        {
          startedAt: 1700000000000,
          method: 'GET',
          url: 'https://example.com/index.html',
          headers: {},
          response: { status: 200, headers: {} },
        },
      ]
      const har = assembleHar(rawList)
      expect(har.log.version).toBe('1.2')
      expect(har.log.creator.name).toBe('Analysor Chrome Extension')
      expect(har.log.pages).toHaveLength(1)
      expect(har.log.entries).toHaveLength(1)
      expect(har.log.entries[0].request.url).toBe('https://example.com/index.html')
    })
  })

  describe('assembleExtJson', () => {
    it('wraps entries in Analysor envelope with extension-capture format', () => {
      const ext = assembleExtJson([])
      expect(ext.analysor.format).toBe('extension-capture')
      expect(ext.analysor.version).toBe('1.0.0')
      expect(ext.capture.pages).toHaveLength(1)
      expect(ext.entries).toEqual([])
    })

    it('preserves raw CDP fields like requestId, cdpTimestamp, and responseBase64', () => {
      const rawEntries = [
        {
          requestId: 'req-cdp-42',
          startedAt: 1700000000000,
          cdpTimestamp: 123.456,
          endTimestamp: 123.789,
          method: 'POST',
          url: 'https://example.com/api',
          headers: { 'content-type': 'application/json' },
          postData: '{"test":true}',
          encodedDataLength: 512,
          responseBody: 'data:xyz',
          responseBase64: true,
          resourceType: 'XHR',
        },
      ]

      const ext = assembleExtJson(rawEntries)
      expect(ext.entries).toHaveLength(1)
      const e = ext.entries[0]
      expect(e.requestId).toBe('req-cdp-42')
      expect(e.cdpTimestamp).toBe(123.456)
      expect(e.endTimestamp).toBe(123.789)
      expect(e.responseBase64).toBe(true)
      expect(e.resourceType).toBe('XHR')
    })
  })
})
