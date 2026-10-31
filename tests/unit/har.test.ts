import { describe, expect, it } from 'vitest'
import { MAX_HAR_BYTES, MAX_HAR_ENTRIES, parseHar, parseArchive } from '../../src/features/ingest/lib/har'

const entry = (over: Record<string, unknown> = {}) => ({
  startedDateTime: '2024-01-01T00:00:00.000Z',
  time: 10,
  request: {
    method: 'GET',
    url: 'https://example.com/api?q=1',
    httpVersion: 'HTTP/2',
    headers: [{ name: 'accept', value: 'application/json' }],
    queryString: [{ name: 'q', value: '1' }],
    cookies: [{ name: 'sid', value: 'abc' }],
    headersSize: 100,
    bodySize: 0,
  },
  response: {
    status: 200,
    statusText: 'OK',
    httpVersion: 'HTTP/2',
    headers: [{ name: 'content-type', value: 'application/json' }],
    cookies: [],
    content: { size: 5, mimeType: 'application/json', text: '{"a":1}' },
    headersSize: 120,
    bodySize: 5,
  },
  cache: {},
  timings: { blocked: 1, dns: 2, ssl: 1, connect: 3, send: 1, wait: 8, receive: 1 },
  ...over,
})

describe('parseHar', () => {
  it('normalizes a valid HAR', () => {
    const har = parseHar(JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [entry()] } }), 'a.har', 100)
    expect(har.entries).toHaveLength(1)
    const e = har.entries[0]
    expect(e.method).toBe('GET')
    expect(e.url.host).toBe('example.com')
    expect(e.url.pathname).toBe('/api')
    expect(e.status).toBe(200)
    expect(e.transferSize).toBe(5 + 120)
    expect(e.hasPostData).toBe(false)
    expect(e.bodyText).toBe('{"a":1}')
    expect(e.timings.wait).toBe(8)
  })

  it('keeps content-encoding but drops content-length and transfer-encoding', () => {
    const raw = entry({
      response: {
        ...(entry().response as object),
        headers: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Content-Encoding', value: 'gzip' },
          { name: 'Content-Length', value: '5' },
          { name: 'Transfer-Encoding', value: 'chunked' },
        ],
      },
    })
    const har = parseHar(JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [raw] } }), 'a.har', 100)
    const names = har.entries[0].responseHeaders.map((h) => h.name.toLowerCase())
    expect(names).toEqual(['content-type', 'content-encoding'])
  })

  it('falls back to the URL for query parameters when the HAR list is empty', () => {
    const raw = entry({ request: { ...(entry().request as object), url: 'https://example.com/s?api_key=abc&q=1', queryString: [] } })
    const har = parseHar(JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [raw] } }), 'a.har', 100)
    expect(har.entries[0].queryString).toEqual([{ name: 'api_key', value: 'abc' }, { name: 'q', value: '1' }])
  })

  it('explains a cut-off file in plain words', () => {
    expect(() => parseHar('{"log":{"entries":[', 'cut.har', 10)).toThrow(/not a valid HAR file: the JSON is incomplete or corrupted/)
  })

  it('prefers _transferSize when present', () => {
    const raw = entry({ response: { ...(entry().response as object), _transferSize: 999 } })
    const har = parseHar(JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [raw] } }), 'a.har', 100)
    expect(har.entries[0].transferSize).toBe(999)
  })

  it('detects post data and mime type', () => {
    const raw = entry({
      request: {
        ...(entry().request as object),
        postData: { mimeType: 'application/x-www-form-urlencoded', text: 'a=1' },
      },
    })
    const har = parseHar(JSON.stringify({ log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [raw] } }), 'a.har', 100)
    expect(har.entries[0].hasPostData).toBe(true)
    expect(har.entries[0].postDataMimeType).toBe('application/x-www-form-urlencoded')
  })

  it('throws on invalid JSON', () => {
    expect(() => parseHar('{nope', 'a.har', 100)).toThrow(/Invalid JSON/)
  })

  it('throws on missing log.entries', () => {
    expect(() => parseHar('{"log":{}}', 'a.har', 100)).toThrow(/not a valid HAR/)
  })

  it('normalizes _webSocketMessages when present', () => {
    const wsMessages = [
      { type: 'send', time: 1710000000.1, opcode: 1, data: '{"event":"subscribe"}' },
      { type: 'receive', time: 1710000000.2, opcode: 1, data: '{"event":"subscribed"}' },
    ]
    const raw = entry({
      response: { ...(entry().response as object), status: 101, statusText: 'Switching Protocols' },
      _resourceType: 'websocket',
      _webSocketMessages: wsMessages,
    })
    const har = parseHar(
      JSON.stringify({
        log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [raw] },
      }),
      'ws.har',
      200,
    )
    expect(har.entries[0].status).toBe(101)
    expect(har.entries[0].resourceType).toBe('websocket')
    expect(har.entries[0].webSocketMessages).toHaveLength(2)
    expect(har.entries[0].webSocketMessages?.[0].type).toBe('send')
    expect(har.entries[0].webSocketMessages?.[0].data).toBe('{"event":"subscribe"}')
    expect(har.entries[0].webSocketMessages?.[1].type).toBe('receive')
  })

  it('rejects raw text beyond the byte limit', () => {
    const text = JSON.stringify({
      log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [] },
    })
    expect(() => parseHar(text, 'big.har', text.length, { maxBytes: 10 })).toThrow(
      /exceeds the size limit/,
    )
  })

  it('rejects captures with too many entries', () => {
    const text = JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'c', version: '1' },
        entries: [entry(), entry(), entry()],
      },
    })
    expect(() => parseHar(text, 'many.har', text.length, { maxEntries: 2 })).toThrow(
      /too many entries/,
    )
  })

  it('exposes sane default limits', () => {
    expect(MAX_HAR_BYTES).toBeGreaterThan(0)
    expect(MAX_HAR_ENTRIES).toBeGreaterThan(1000)
  })

  it('computes the time span without spreading huge arrays', () => {
    const text = JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'c', version: '1' },
        entries: [
          entry({ startedDateTime: '2024-01-01T00:00:03.000Z' }),
          entry({ startedDateTime: '2024-01-01T00:00:01.000Z' }),
          entry({ startedDateTime: '2024-01-01T00:00:02.000Z' }),
        ],
      },
    })
    const har = parseHar(text, 'span.har', text.length)
    expect(har.startTime).toBe(Date.parse('2024-01-01T00:00:01.000Z'))
    expect(har.endTime).toBe(Date.parse('2024-01-01T00:00:03.000Z'))
  })

  describe('parseArchive', () => {
    it('accepts standard HAR input and parses it', () => {
      const text = JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'test', version: '1.0' },
          entries: [entry()],
        },
      })
      const result = parseArchive(text, 'archive.har', text.length)
      expect(result.entries).toHaveLength(1)
      expect(result.entries[0].url.full).toBe('https://example.com/api?q=1')
    })

    it('detects Extension JSON and converts before parsing', () => {
      const text = JSON.stringify({
        analysor: {
          version: '1.0.0',
          format: 'extension-capture',
          exportedAt: '2026-09-29T00:00:00.000Z',
        },
        entries: [
          {
            method: 'GET',
            url: 'https://example.com/api/test',
            headers: {},
            response: { status: 200, headers: {} },
          },
        ],
      })
      const result = parseArchive(text, 'capture.analysor.json', text.length)
      expect(result.entries).toHaveLength(1)
      expect(result.entries[0].url.full).toBe('https://example.com/api/test')
    })

    it('throws on unrecognized format', () => {
      const text = JSON.stringify({ unexpected: 'format' })
      expect(() => parseArchive(text, 'unknown.json', text.length)).toThrow(
        /not a recognized archive format/,
      )
    })
  })
})
