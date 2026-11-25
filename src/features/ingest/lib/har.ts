import type {
  HarDoc,
  HarEntry,
  HarHeader,
  HarTimings,
  HarWebSocketMessage,
  ParseLimits,
  NormalizedEntry,
  NormalizedHar,
} from '../../../shared/types/har'
import { splitUrl, type UrlParts } from '../../../shared/lib/url'
import { guessResourceType } from '../../../shared/lib/mime'
import { MAX_HAR_BYTES, MAX_HAR_ENTRIES } from './limits'
import { detectFormat } from './detect-format.js'
import { convertExtensionJsonToHar, type ExtensionJsonDoc } from './convert-extension-json.js'

export type { UrlParts, ParseLimits, NormalizedEntry, NormalizedHar }
export { MAX_HAR_BYTES, MAX_HAR_ENTRIES }


function toNumber(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function toStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

function toArr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}

/**
 * Headers dropped from the normalized model. `content-encoding` is deliberately
 * kept: the ROI and insights modules read it to detect uncompressed responses.
 */
const DROPPED_HEADERS = ['content-length', 'transfer-encoding']

/** A readable error for files that are cut off, corrupted, or not JSON at all. */
function invalidJsonError(fileName: string, cause: unknown): Error {
  const detail = cause instanceof Error ? cause.message : 'parse error'
  return new Error(`"${fileName}" is not a valid HAR file: the JSON is incomplete or corrupted (Invalid JSON: ${detail})`)
}

/**
 * Uses the HAR's parsed query list, falling back to the URL itself when a tool
 * left the list empty, so query-based filters and secret scans still see the params.
 */
function normalizeQuery(list: unknown, url: string): { name: string; value: string }[] {
  const parsed = toArr<Record<string, unknown>>(list).map((q) => ({ name: toStr(q.name), value: toStr(q.value) }))
  if (parsed.length || !url.includes('?')) return parsed
  try {
    return [...new URL(url).searchParams].map(([name, value]) => ({ name, value }))
  } catch {
    return []
  }
}

function pickHeaders(list: unknown, filterOut: readonly string[] = DROPPED_HEADERS): HarHeader[] {
  return toArr<Record<string, unknown>>(list)
    .map((h) => ({
      name: toStr(h.name),
      value: toStr(h.value),
      comment: h.comment !== undefined ? toStr(h.comment) : undefined,
    }))
    .filter((h) => h.name !== '' && !filterOut.includes(h.name.toLowerCase()))
}

export function normalizeHarDoc(
  raw: HarDoc,
  fileName: string,
  fileSize: number,
  limits: ParseLimits = {},
): NormalizedHar {
  const maxEntries = limits.maxEntries ?? MAX_HAR_ENTRIES
  const log = raw?.log
  if (!log || !Array.isArray(log.entries)) {
    throw new Error(`"${fileName}" is not a valid HAR file (missing log.entries)`)
  }
  if (log.entries.length > maxEntries) {
    throw new Error(
      `"${fileName}" has too many entries (${log.entries.length.toLocaleString()} > ${maxEntries.toLocaleString()})`,
    )
  }

  const pages = toArr<Record<string, unknown>>(log.pages).map((p) => ({
    id: toStr(p.id),
    title: toStr(p.title),
    startedAt: Date.parse(toStr(p.startedDateTime)) || 0,
  }))

  const entries: NormalizedEntry[] = log.entries.map((e, index) => {
    const request = (e.request ?? {}) as unknown as Record<string, unknown>
    const response = (e.response ?? {}) as unknown as Record<string, unknown>
    const content = (response.content ?? {}) as unknown as Record<string, unknown>
    const timingsRaw = (e.timings ?? {}) as HarTimings
    const bodyText = content.text !== undefined ? toStr(content.text) : ''
    const postData = request.postData as Record<string, unknown> | undefined
    const mimeType = toStr(content.mimeType)
    const transferSize =
      typeof response._transferSize === 'number' && response._transferSize >= 0
        ? response._transferSize
        : Math.max(toNumber(response.bodySize, 0) + toNumber(response.headersSize, 0), 0)
    const rawEntry = e as unknown as HarEntry
    const initiator = rawEntry._initiator

    return {
      index,
      raw: rawEntry,
      startedAt: Date.parse(toStr(e.startedDateTime)) || 0,
      method: toStr(request.method, 'GET'),
      url: splitUrl(toStr(request.url)),
      // Some recorders write -1 for a request that got no response
      status: Math.max(toNumber(response.status, 0), 0),
      statusText: toStr(response.statusText),
      mimeType,
      resourceType: toStr(rawEntry._resourceType) || guessResourceType(mimeType),
      initiatorType: toStr(initiator?.type),
      time: toNumber(e.time, 0),
      timings: {
        blocked: toNumber(timingsRaw.blocked, -1),
        dns: toNumber(timingsRaw.dns, -1),
        ssl: toNumber(timingsRaw.ssl, -1),
        connect: toNumber(timingsRaw.connect, -1),
        send: toNumber(timingsRaw.send, -1),
        wait: toNumber(timingsRaw.wait, -1),
        receive: toNumber(timingsRaw.receive, -1),
      },
      timingsRaw,
      requestHeaders: pickHeaders(request.headers),
      requestCookies: toArr<Record<string, unknown>>(request.cookies).map((c) => ({
        name: toStr(c.name),
        value: toStr(c.value),
        path: c.path !== undefined ? toStr(c.path) : undefined,
        domain: c.domain !== undefined ? toStr(c.domain) : undefined,
        httpOnly: typeof c.httpOnly === 'boolean' ? c.httpOnly : undefined,
        secure: typeof c.secure === 'boolean' ? c.secure : undefined,
      })),
      queryString: normalizeQuery(request.queryString, toStr(request.url)),
      responseHeaders: pickHeaders(response.headers),
      responseCookies: toArr<Record<string, unknown>>(response.cookies).map((c) => ({
        name: toStr(c.name),
        value: toStr(c.value),
        path: c.path !== undefined ? toStr(c.path) : undefined,
        domain: c.domain !== undefined ? toStr(c.domain) : undefined,
        httpOnly: typeof c.httpOnly === 'boolean' ? c.httpOnly : undefined,
        secure: typeof c.secure === 'boolean' ? c.secure : undefined,
        sameSite: c.sameSite !== undefined ? toStr(c.sameSite) : undefined,
      })),
      hasPostData: postData !== undefined && toStr(postData.text) !== '',
      postDataText: toStr(postData?.text),
      postDataMimeType: toStr(postData?.mimeType),
      bodyText,
      bodySize: toNumber(content.size, bodyText.length),
      transferSize,
      headersSize: toNumber(response.headersSize, 0),
      serverIPAddress: toStr(e.serverIPAddress),
      connection: toStr(e.connection),
      pageref: toStr(e.pageref),
      error: toStr(response._error),
      redirectURL: toStr(response.redirectURL),
      encoding: toStr(content.encoding),
      initiatorUrl: toStr(initiator?.url),
      webSocketMessages: Array.isArray(rawEntry._webSocketMessages)
        ? (rawEntry._webSocketMessages as HarWebSocketMessage[])
        : undefined,
    }
  })

  // Loop-reduce instead of Math.min(...starts): spreading an attacker-length
  // array throws RangeError once it exceeds the call-stack argument limit.
  let startTime = 0
  let endTime = 0
  for (const e of entries) {
    if (e.startedAt > 0) {
      if (startTime === 0 || e.startedAt < startTime) startTime = e.startedAt
      if (e.startedAt > endTime) endTime = e.startedAt
    }
  }
  const creator = (log.creator ?? {}) as Record<string, unknown>

  return {
    fileName,
    fileSize,
    creator: { name: toStr(creator.name, 'unknown'), version: toStr(creator.version, '') },
    browser: log.browser
      ? { name: toStr(log.browser.name, ''), version: toStr(log.browser.version, '') }
      : undefined,
    version: toStr(log.version, '1.2'),
    pages,
    entries,
    startTime,
    endTime,
    raw,
  }
}

export function parseHar(
  rawText: string,
  fileName: string,
  fileSize: number,
  limits: ParseLimits = {},
): NormalizedHar {
  const maxBytes = limits.maxBytes ?? MAX_HAR_BYTES
  if (rawText.length > maxBytes) {
    throw new Error(
      `"${fileName}" exceeds the size limit (${(rawText.length / 1024 / 1024).toFixed(1)} MB > ${(maxBytes / 1024 / 1024).toFixed(0)} MB)`,
    )
  }
  let raw: HarDoc
  try {
    raw = JSON.parse(rawText) as HarDoc
  } catch (e) {
    throw invalidJsonError(fileName, e)
  }
  return normalizeHarDoc(raw, fileName, fileSize, limits)
}

/**
 * Parse a raw text payload that may be standard HAR or Analysor Extension JSON.
 * Auto-detects format, converts Extension JSON to HAR transparently, and normalizes without double serialization.
 */
export function parseArchive(
  rawText: string,
  fileName: string,
  fileSize: number,
  limits: ParseLimits = {},
): NormalizedHar {
  const maxBytes = limits.maxBytes ?? MAX_HAR_BYTES
  if (rawText.length > maxBytes) {
    throw new Error(
      `"${fileName}" exceeds the size limit (${(rawText.length / 1024 / 1024).toFixed(1)} MB > ${(maxBytes / 1024 / 1024).toFixed(0)} MB)`,
    )
  }

  let doc: unknown
  try {
    doc = JSON.parse(rawText)
  } catch (e) {
    throw invalidJsonError(fileName, e)
  }

  const format = detectFormat(doc)

  if (format === 'extension-json') {
    const harDoc = convertExtensionJsonToHar(doc as ExtensionJsonDoc)
    return normalizeHarDoc(harDoc, fileName, fileSize, limits)
  }

  if (format === 'har') {
    return normalizeHarDoc(doc as HarDoc, fileName, fileSize, limits)
  }

  throw new Error(
    `"${fileName}" is not a recognized archive format (expected HAR 1.2 or Analysor Extension JSON)`,
  )
}
