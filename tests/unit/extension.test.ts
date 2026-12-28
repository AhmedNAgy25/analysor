import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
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

  describe('recording session', () => {
    type Listener = (...args: unknown[]) => unknown
    type HarEntry = {
      time: number
      request: { method: string; url: string }
      response: {
        status: number
        redirectURL: string
        _transferSize: number
        _error?: string
        content: { text: string }
      }
    }

    const TAB = 7
    const START_MS = 1700000000000
    let exportFormat: string
    let downloads: string[]
    let onEvent: Listener
    let onDetach: Listener
    let onMessage: Listener
    let readBody: () => Promise<unknown>

    const send = (action: string) =>
      new Promise((resolve) => onMessage({ action, tabId: TAB }, {}, resolve))
    const cdp = (method: string, params: object) =>
      onEvent({ tabId: TAB }, `Network.${method}`, params) as Promise<void>
    const request = (requestId: string, url: string, at: number, redirectResponse?: object) =>
      cdp('requestWillBeSent', {
        requestId,
        request: { method: 'GET', url, headers: {} },
        timestamp: 100 + at,
        wallTime: START_MS / 1000 + at,
        type: 'Document',
        redirectResponse,
      })
    const response = (requestId: string, status: number) =>
      cdp('responseReceived', { requestId, response: { status, statusText: '', headers: {} } })
    const finish = (requestId: string, at: number) =>
      cdp('loadingFinished', { requestId, timestamp: 100 + at, encodedDataLength: 10 })
    const redirect = (status: number, location: string) => ({
      status,
      statusText: 'Found',
      headers: { Location: location },
      encodedDataLength: 321,
    })
    const exported = (index = 0) =>
      JSON.parse(Buffer.from(downloads[index].split(',')[1], 'base64').toString('utf-8'))
    const harEntries = (index = 0): HarEntry[] => exported(index).log.entries

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: START_MS })
      exportFormat = 'har'
      downloads = []
      readBody = async () => ({ body: 'ok', base64Encoded: false })
      const event = (keep: (listener: Listener) => void) => ({ addListener: keep })
      vi.stubGlobal('chrome', {
        action: { setBadgeText: vi.fn(), setBadgeBackgroundColor: vi.fn() },
        storage: { local: { get: async () => ({ exportFormat }) } },
        downloads: { download: ({ url }: { url: string }) => downloads.push(url) },
        tabs: { onRemoved: event(() => {}) },
        runtime: { onMessage: event((listener) => (onMessage = listener)) },
        debugger: {
          attach: async () => {},
          detach: async () => {},
          sendCommand: async (_target: unknown, method: string) =>
            method === 'Network.getResponseBody' ? readBody() : undefined,
          onEvent: event((listener) => (onEvent = listener)),
          onDetach: event((listener) => (onDetach = listener)),
        },
      })
      vi.resetModules()
      await import('../../extension/background.js')
      await send('startRecording')
    })

    afterEach(() => {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    })

    it('exports every hop of a redirect as its own entry', async () => {
      await request('1', 'https://example.com/old', 0)
      await request('1', 'https://example.com/mid', 0.1, redirect(301, '/mid'))
      await request('1', 'https://example.com/new', 0.3, redirect(302, '/new'))
      await response('1', 200)
      await finish('1', 0.6)
      await send('stopRecording')

      const entries = harEntries()
      expect(
        entries.map((e) => [e.request.url, e.response.status, e.response.redirectURL, e.time]),
      ).toEqual([
        ['https://example.com/old', 301, '/mid', 100],
        ['https://example.com/mid', 302, '/new', 200],
        ['https://example.com/new', 200, '', 300],
      ])
      expect(entries.map((e) => e.response._transferSize)).toEqual([321, 321, 10])
      expect(entries.map((e) => e.response.content.text)).toEqual(['', '', 'ok'])
      expect(entries.every((e) => e.response._error === undefined)).toBe(true)
    })

    it('exports requests that are still loading, marked as unfinished', async () => {
      exportFormat = 'both'
      await request('done', 'https://example.com/done', 0)
      await response('done', 200)
      await finish('done', 0.1)
      await request('stream', 'https://example.com/stream', 0.5)
      await response('stream', 200)
      await request('silent', 'https://example.com/silent', 1)
      vi.setSystemTime(START_MS + 3000)
      await send('stopRecording')

      const entries = harEntries()
      expect(entries.map((e) => [e.request.url, e.response.status, e.time])).toEqual([
        ['https://example.com/done', 200, 100],
        ['https://example.com/stream', 200, 2500],
        ['https://example.com/silent', 0, 2000],
      ])
      expect(entries[0].response._error).toBeUndefined()
      expect(entries[1].response._error).toMatch(/^unfinished/)
      expect(entries[2].response._error).toMatch(/^unfinished/)

      const errors = exported(1).entries.map((e: { error: string | null }) => e.error)
      expect(errors).toEqual([null, entries[1].response._error, entries[2].response._error])
    })

    it('exports a loaded request once when recording stops while its body is read', async () => {
      let deliverBody: (body: unknown) => void = () => {}
      readBody = () => new Promise((resolve) => (deliverBody = resolve))
      await request('1', 'https://example.com/data', 0)
      await response('1', 200)
      const finished = finish('1', 0.1)
      await send('stopRecording')

      const entries = harEntries()
      expect(entries).toHaveLength(1)
      expect(entries[0].time).toBe(100)
      expect(entries[0].response._error).toBeUndefined()

      // The late body must not leak into the next recording
      await send('startRecording')
      deliverBody({ body: 'late', base64Encoded: false })
      await finished
      await send('stopRecording')
      expect(harEntries(1)).toEqual([])
    })

    it('exports unfinished requests when the debugger is detached', async () => {
      await request('1', 'https://example.com/slow', 0)
      onDetach({ tabId: TAB })
      await vi.waitFor(() => expect(downloads).toHaveLength(1))

      expect(harEntries()[0].request.url).toBe('https://example.com/slow')
      expect(harEntries()[0].response._error).toMatch(/^unfinished/)
    })
  })
})
