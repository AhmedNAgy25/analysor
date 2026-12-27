import type { HarDoc, HarEntry, HarHeader, HarCookie, HarQueryString } from '../../../shared/types/har.js'

/** Shape of a single raw CDP entry from the extension background.js */
export interface ExtensionRawEntry {
  requestId?: string
  startedAt?: number
  cdpTimestamp?: number
  endTimestamp?: number
  method?: string
  url?: string
  headers?: Record<string, string> | Array<{ name: string; value: string }>
  postData?: string | null
  initiator?: {
    type?: string
    stack?: { callFrames: Array<{ functionName?: string; url: string; lineNumber?: number; columnNumber?: number }> }
    url?: string
    lineNumber?: number
    columnNumber?: number
  } | null
  resourceType?: string
  response?: {
    status?: number
    statusText?: string
    headers?: Record<string, string> | Array<{ name: string; value: string }>
    mimeType?: string
    protocol?: string
    remoteIPAddress?: string
    timing?: {
      requestTime?: number
      dnsStart?: number
      dnsEnd?: number
      connectStart?: number
      connectEnd?: number
      sslStart?: number
      sslEnd?: number
      sendStart?: number
      sendEnd?: number
      receiveHeadersEnd?: number
    }
  } | null
  encodedDataLength?: number
  responseBody?: string
  responseBase64?: boolean
  error?: string | null
}

/** Shape of the full Analysor Extension JSON envelope */
export interface ExtensionJsonDoc {
  analysor: {
    version: string
    format: 'extension-capture'
    exportedAt: string
    browser?: { name?: string; version?: string }
    extensionVersion?: string
  }
  capture?: {
    startTime?: number
    tabUrl?: string
    tabTitle?: string
    pages?: Array<{ id: string; title: string; startedAt?: number }>
  }
  entries?: ExtensionRawEntry[]
  /** Present when exported from DevTools panel (already HAR-shaped) */
  harEntries?: HarEntry[]
}

/** Parse cookie name-value pairs and attributes from a header value string */
function parseCookieHeader(value: string, isSetCookie: boolean): HarCookie[] {
  const cookies: HarCookie[] = []
  if (isSetCookie) {
    const parts = value.split(';')
    const firstPart = parts[0]?.trim() || ''
    const eqIdx = firstPart.indexOf('=')
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim()
      const val = firstPart.slice(eqIdx + 1).trim()
      const cookie: HarCookie = { name, value: val }
      for (let i = 1; i < parts.length; i++) {
        const attr = parts[i].trim()
        const attrEq = attr.indexOf('=')
        if (attrEq > 0) {
          const attrName = attr.slice(0, attrEq).trim().toLowerCase()
          const attrVal = attr.slice(attrEq + 1).trim()
          if (attrName === 'path') cookie.path = attrVal
          else if (attrName === 'domain') cookie.domain = attrVal
          else if (attrName === 'expires') cookie.expires = attrVal
          else if (attrName === 'samesite') cookie.sameSite = attrVal
        } else {
          const flag = attr.toLowerCase()
          if (flag === 'httponly') cookie.httpOnly = true
          else if (flag === 'secure') cookie.secure = true
        }
      }
      cookies.push(cookie)
    }
  } else {
    const parts = value.split(';')
    for (const part of parts) {
      const eqIdx = part.indexOf('=')
      if (eqIdx > 0) {
        const name = part.slice(0, eqIdx).trim()
        const val = part.slice(eqIdx + 1).trim()
        if (name) {
          cookies.push({ name, value: val })
        }
      }
    }
  }
  return cookies
}

/** Convert CDP flat headers object or array to HAR headers array */
function normalizeHeaders(
  headers: Record<string, string> | Array<{ name: string; value: string }> | undefined,
): HarHeader[] {
  if (!headers) return []
  if (Array.isArray(headers)) {
    return headers.map((h) => ({ name: String(h.name), value: String(h.value) }))
  }
  if (typeof headers === 'object') {
    return Object.entries(headers).map(([name, value]) => ({
      name,
      value: String(value),
    }))
  }
  return []
}

/** Extract cookies from HAR-format header array */
function extractCookies(headers: HarHeader[], headerName: string): HarCookie[] {
  const isSetCookie = headerName.toLowerCase() === 'set-cookie'
  const cookies: HarCookie[] = []
  for (const h of headers) {
    if (h.name.toLowerCase() === headerName.toLowerCase()) {
      cookies.push(...parseCookieHeader(h.value, isSetCookie))
    }
  }
  return cookies
}

/** Parse URL query string into name-value pairs */
function parseQueryString(urlStr: string): HarQueryString[] {
  try {
    const url = new URL(urlStr)
    const qs: HarQueryString[] = []
    url.searchParams.forEach((value, name) => qs.push({ name, value }))
    return qs
  } catch {
    return []
  }
}

/** Convert a single raw CDP entry to a HAR 1.2 entry */
export function convertEntry(raw: ExtensionRawEntry): HarEntry {
  const response = raw.response ?? {}
  const timing = response.timing ?? {}

  // Queueing lasts until the first phase that happened. A reused connection has no DNS or
  // connect phase (-1), so its first phase is sending the request.
  const blocked =
    [timing.dnsStart, timing.connectStart, timing.sendStart].find((start) => (start ?? -1) >= 0) ?? 0
  const dns =
    (timing.dnsEnd ?? -1) >= 0 && (timing.dnsStart ?? -1) >= 0
      ? Math.max(0, (timing.dnsEnd ?? 0) - (timing.dnsStart ?? 0))
      : -1
  const connect =
    (timing.connectEnd ?? -1) >= 0 && (timing.connectStart ?? -1) >= 0
      ? Math.max(0, (timing.connectEnd ?? 0) - (timing.connectStart ?? 0))
      : -1
  const ssl =
    (timing.sslEnd ?? -1) >= 0 && (timing.sslStart ?? -1) >= 0
      ? Math.max(0, (timing.sslEnd ?? 0) - (timing.sslStart ?? 0))
      : -1
  const send =
    (timing.sendEnd ?? -1) >= 0 && (timing.sendStart ?? -1) >= 0
      ? Math.max(0, (timing.sendEnd ?? 0) - (timing.sendStart ?? 0))
      : 0
  const wait =
    (timing.receiveHeadersEnd ?? -1) >= 0 && (timing.sendEnd ?? -1) >= 0
      ? Math.max(0, (timing.receiveHeadersEnd ?? 0) - (timing.sendEnd ?? 0))
      : 0

  let totalDuration = 0
  if (raw.endTimestamp && raw.cdpTimestamp) {
    totalDuration = Math.max(0, (raw.endTimestamp - raw.cdpTimestamp) * 1000)
  } else {
    totalDuration = Math.max(
      0,
      (blocked > 0 ? blocked : 0) +
        (dns > 0 ? dns : 0) +
        (connect > 0 ? connect : 0) +
        send +
        wait,
    )
  }

  const receive = Math.max(
    0,
    totalDuration -
      (blocked > 0 ? blocked : 0) -
      (dns > 0 ? dns : 0) -
      (connect > 0 ? connect : 0) -
      send -
      wait,
  )

  const requestHeaders = normalizeHeaders(raw.headers)
  const responseHeaders = normalizeHeaders(response.headers)
  const redirectURL = responseHeaders.find((h) => h.name.toLowerCase() === 'location')?.value ?? ''

  return {
    startedDateTime: new Date(raw.startedAt ?? Date.now()).toISOString(),
    time: Math.round(totalDuration),
    request: {
      method: raw.method ?? 'GET',
      url: raw.url ?? '',
      httpVersion: response.protocol ?? 'HTTP/1.1',
      headers: requestHeaders,
      queryString: parseQueryString(raw.url ?? ''),
      cookies: extractCookies(requestHeaders, 'cookie'),
      headersSize: -1,
      bodySize: raw.postData ? raw.postData.length : 0,
      postData: raw.postData
        ? {
            mimeType:
              requestHeaders.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '',
            text: raw.postData,
          }
        : undefined,
    },
    response: {
      status: response.status ?? 0,
      statusText: response.statusText ?? '',
      httpVersion: response.protocol ?? 'HTTP/1.1',
      headers: responseHeaders,
      cookies: extractCookies(responseHeaders, 'set-cookie'),
      content: {
        size: raw.responseBase64
          ? Math.ceil(((raw.responseBody?.length ?? 0) * 3) / 4)
          : (raw.responseBody?.length ?? raw.encodedDataLength ?? 0),
        mimeType: response.mimeType ?? '',
        text: raw.responseBody ?? '',
        encoding: raw.responseBase64 ? 'base64' : undefined,
      },
      redirectURL,
      headersSize: -1,
      bodySize: raw.encodedDataLength ?? -1,
      _transferSize: raw.encodedDataLength ?? 0,
      _error: raw.error ?? undefined,
    },
    cache: {},
    timings: { blocked, dns, ssl, connect, send, wait, receive },
    serverIPAddress: response.remoteIPAddress ?? '',
    pageref: 'page_1',
    _resourceType: raw.resourceType ?? '',
    _initiator: raw.initiator
      ? {
          type: raw.initiator.type ?? '',
          stack: raw.initiator.stack,
          url: raw.initiator.url,
          lineNumber: raw.initiator.lineNumber,
          columnNumber: raw.initiator.columnNumber,
        }
      : undefined,
  }
}

/**
 * Convert an Analysor Extension JSON document to a HAR 1.2 document.
 *
 * Handles two sub-formats:
 * 1. Raw CDP entries (`entries[]`) — from background.js popup recording
 * 2. Pre-HAR entries (`harEntries[]`) — from DevTools panel export
 */
export function convertExtensionJsonToHar(doc: ExtensionJsonDoc): HarDoc {
  const browserVersion = doc.analysor?.browser?.version ?? ''
  const startTime = doc.capture?.startTime ?? Date.now()

  // Build pages array
  const pages = (doc.capture?.pages ?? []).map((p) => ({
    startedDateTime: new Date(p.startedAt ?? startTime).toISOString(),
    id: p.id,
    title: p.title,
    pageTimings: { onLoad: -1, onContentLoad: -1 },
  }))

  if (pages.length === 0) {
    pages.push({
      startedDateTime: new Date(startTime).toISOString(),
      id: 'page_1',
      title: doc.capture?.tabTitle ?? 'Analysor Capture',
      pageTimings: { onLoad: -1, onContentLoad: -1 },
    })
  }

  // Convert entries
  let harEntries: HarEntry[]
  if (doc.harEntries && doc.harEntries.length > 0) {
    // DevTools panel export — entries are already HAR-shaped
    harEntries = doc.harEntries
  } else {
    // Background.js raw CDP entries — convert each
    harEntries = (doc.entries ?? []).map(convertEntry).filter(Boolean)
  }

  return {
    log: {
      version: '1.2',
      creator: {
        name: 'Analysor Chrome Extension',
        version: doc.analysor?.extensionVersion ?? '1.0.0',
      },
      browser: { name: 'Chrome', version: browserVersion },
      pages,
      entries: harEntries,
    },
  }
}
