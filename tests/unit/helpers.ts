import type { NormalizedEntry } from '../../src/shared/types/har'

export function makeEntry(over: Partial<NormalizedEntry> = {}): NormalizedEntry {
  return {
    index: 0,
    raw: {} as never,
    startedAt: 0,
    method: 'GET',
    url: {
      protocol: 'https',
      host: 'example.com',
      port: '',
      pathname: '/',
      search: '',
      full: 'https://example.com/',
    },
    status: 200,
    statusText: 'OK',
    mimeType: 'text/html',
    resourceType: 'document',
    initiatorType: 'other',
    time: 0,
    timings: { blocked: -1, dns: -1, ssl: -1, connect: -1, send: -1, wait: -1, receive: -1 },
    timingsRaw: {},
    requestHeaders: [],
    requestCookies: [],
    queryString: [],
    responseHeaders: [],
    responseCookies: [],
    hasPostData: false,
    postDataText: '',
    postDataMimeType: '',
    bodyText: '',
    bodySize: 0,
    transferSize: 0,
    headersSize: 0,
    serverIPAddress: '',
    connection: '',
    pageref: '',
    error: '',
    redirectURL: '',
    encoding: '',
    initiatorUrl: '',
    ...over,
  }
}

export function makeHarJson(
  entries: Record<string, unknown>[],
  over: Record<string, unknown> = {},
): string {
  return JSON.stringify({
    log: {
      version: '1.2',
      creator: { name: 'test', version: '1.0' },
      pages: [],
      entries,
      ...over,
    },
  })
}
