import { describe, it, expect } from 'vitest'
import {
  convertExtensionJsonToHar,
  type ExtensionJsonDoc,
} from '../../src/features/ingest/lib/convert-extension-json'
import { parseHar, parseArchive } from '../../src/features/ingest/lib/har'

function makeExtDoc(overrides: Partial<ExtensionJsonDoc> = {}): ExtensionJsonDoc {
  return {
    analysor: {
      version: '1.0.0',
      format: 'extension-capture',
      exportedAt: '2026-09-29T10:00:00.000Z',
      browser: { name: 'Chrome', version: '129.0' },
      extensionVersion: '1.0.0',
    },
    capture: {
      startTime: 1727600400000,
      tabUrl: 'https://example.com',
      tabTitle: 'Example',
      pages: [{ id: 'page_1', title: 'Example', startedAt: 1727600400000 }],
    },
    entries: [],
    ...overrides,
  }
}

describe('convertExtensionJsonToHar', () => {
  it('produces valid HAR 1.2 structure from empty entries', () => {
    const doc = makeExtDoc({ entries: [] })
    const har = convertExtensionJsonToHar(doc)

    expect(har.log.version).toBe('1.2')
    expect(har.log.creator.name).toBe('Analysor Chrome Extension')
    expect(har.log.pages).toHaveLength(1)
    expect(har.log.entries).toEqual([])
  })

  it('converts a GET request with complete timing details', () => {
    const doc = makeExtDoc({
      entries: [
        {
          requestId: 'req-1',
          startedAt: 1727600400100,
          cdpTimestamp: 100.0,
          endTimestamp: 100.25,
          method: 'GET',
          url: 'https://api.example.com/items?limit=10&offset=0',
          headers: {
            accept: 'application/json',
            cookie: 'session_id=s123; user=test',
          },
          resourceType: 'Fetch',
          response: {
            status: 200,
            statusText: 'OK',
            protocol: 'h2',
            remoteIPAddress: '192.0.2.1',
            headers: {
              'content-type': 'application/json',
              'set-cookie': 'sid=new_session; Path=/; Secure; HttpOnly',
            },
            mimeType: 'application/json',
            timing: {
              dnsStart: 0,
              dnsEnd: 15,
              connectStart: 15,
              connectEnd: 45,
              sslStart: 25,
              sslEnd: 45,
              sendStart: 45,
              sendEnd: 50,
              receiveHeadersEnd: 150,
            },
          },
          encodedDataLength: 1200,
          responseBody: '{"items":[1,2,3]}',
        },
      ],
    })

    const har = convertExtensionJsonToHar(doc)
    expect(har.log.entries).toHaveLength(1)
    const entry = har.log.entries[0]

    expect(entry.request.method).toBe('GET')
    expect(entry.request.url).toBe('https://api.example.com/items?limit=10&offset=0')
    expect(entry.request.queryString).toEqual([
      { name: 'limit', value: '10' },
      { name: 'offset', value: '0' },
    ])
    expect(entry.request.cookies).toEqual([
      { name: 'session_id', value: 's123' },
      { name: 'user', value: 'test' },
    ])
    expect(entry.response.status).toBe(200)
    expect(entry.response.cookies[0].name).toBe('sid')
    expect(entry.response.cookies[0].value).toBe('new_session')
    expect(entry.response.cookies[0].httpOnly).toBe(true)
    expect(entry.response.cookies[0].secure).toBe(true)
    expect(entry.response.content.text).toBe('{"items":[1,2,3]}')
    expect(entry.time).toBe(250) // (100.25 - 100.0) * 1000
    expect(entry.timings.dns).toBe(15)
    expect(entry.timings.connect).toBe(30)
    expect(entry.timings.ssl).toBe(20)
    expect(entry.timings.send).toBe(5)
    expect(entry.timings.wait).toBe(100)
    expect(entry.serverIPAddress).toBe('192.0.2.1')
  })

  it.each([
    ['a new connection', { dnsStart: 200, dnsEnd: 210, connectStart: 210, connectEnd: 230, sendStart: 230, sendEnd: 231, receiveHeadersEnd: 330 }, 340],
    ['a new connection without a DNS lookup', { dnsStart: -1, dnsEnd: -1, connectStart: 200, connectEnd: 230, sendStart: 230, sendEnd: 231, receiveHeadersEnd: 330 }, 340],
    ['a reused connection', { dnsStart: -1, dnsEnd: -1, connectStart: -1, connectEnd: -1, sendStart: 200, sendEnd: 201, receiveHeadersEnd: 300 }, 310],
  ])('counts the wait for %s as blocked, not as receive', (_name, timing, total) => {
    const raw = { response: { timing }, cdpTimestamp: 100, endTimestamp: 100 + total / 1000 }
    const entry = convertExtensionJsonToHar(makeExtDoc({ entries: [raw] })).log.entries[0]
    expect(entry.time).toBe(total)
    expect(entry.timings.blocked).toBe(200)
    expect(entry.timings.wait).toBe(99)
    expect(entry.timings.receive).toBeCloseTo(10)
  })

  it('converts a POST request with postData and base64 body', () => {
    const doc = makeExtDoc({
      entries: [
        {
          method: 'POST',
          url: 'https://api.example.com/upload',
          headers: { 'content-type': 'application/json' },
          postData: '{"name":"avatar.png"}',
          response: {
            status: 201,
            statusText: 'Created',
            headers: { 'content-type': 'image/png' },
            mimeType: 'image/png',
          },
          responseBody: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          responseBase64: true,
          encodedDataLength: 85,
        },
      ],
    })

    const har = convertExtensionJsonToHar(doc)
    const entry = har.log.entries[0]
    expect(entry.request.method).toBe('POST')
    expect(entry.request.postData?.text).toBe('{"name":"avatar.png"}')
    expect(entry.response.status).toBe(201)
    expect(entry.response.content.encoding).toBe('base64')
    expect(entry.response.content.size).toBe(72)
  })

  it('handles failed / aborted requests with error text', () => {
    const doc = makeExtDoc({
      entries: [
        {
          method: 'GET',
          url: 'https://unreachable.example.com/test',
          error: 'net::ERR_NAME_NOT_RESOLVED',
        },
      ],
    })

    const har = convertExtensionJsonToHar(doc)
    const entry = har.log.entries[0]
    expect(entry.response.status).toBe(0)
    expect(entry.response._error).toBe('net::ERR_NAME_NOT_RESOLVED')
  })

  it('uses harEntries when exported from DevTools panel', () => {
    const doc = makeExtDoc({
      harEntries: [
        {
          startedDateTime: '2026-09-29T10:00:00.000Z',
          time: 50,
          request: {
            method: 'GET',
            url: 'https://devtools.example.com/data',
            httpVersion: 'HTTP/2.0',
            headers: [],
            queryString: [],
            cookies: [],
            headersSize: 100,
            bodySize: 0,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/2.0',
            headers: [],
            cookies: [],
            content: { size: 20, mimeType: 'application/json', text: '{}' },
            redirectURL: '',
            headersSize: 200,
            bodySize: 20,
          },
          cache: {},
          timings: { send: 1, wait: 40, receive: 9 },
        },
      ],
      entries: [],
    })

    const har = convertExtensionJsonToHar(doc)
    expect(har.log.entries).toHaveLength(1)
    expect(har.log.entries[0].request.url).toBe('https://devtools.example.com/data')
  })

  it('round-trips cleanly through parseHar and parseArchive', () => {
    const doc = makeExtDoc({
      entries: [
        {
          method: 'GET',
          url: 'https://example.com/index.html',
          headers: { host: 'example.com' },
          response: {
            status: 200,
            statusText: 'OK',
            headers: { 'content-type': 'text/html' },
            mimeType: 'text/html',
          },
          responseBody: '<!DOCTYPE html><html><body>Hello</body></html>',
        },
      ],
    })

    const har = convertExtensionJsonToHar(doc)
    const harText = JSON.stringify(har)
    const normalizedFromHar = parseHar(harText, 'test.har', harText.length)
    expect(normalizedFromHar.entries).toHaveLength(1)
    expect(normalizedFromHar.entries[0].url.full).toBe('https://example.com/index.html')

    const extText = JSON.stringify(doc)
    const normalizedFromArchive = parseArchive(extText, 'test.analysor.json', extText.length)
    expect(normalizedFromArchive.entries).toHaveLength(1)
    expect(normalizedFromArchive.entries[0].url.full).toBe('https://example.com/index.html')
  })
})
