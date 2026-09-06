import type {
  HarCookie,
  HarDoc,
  HarEntry,
  HarHeader,
  HarQueryString,
  HarTimings,
  HarWebSocketMessage,
} from '../types/har'
import { splitUrl, type UrlParts } from './url'
import { guessResourceType } from './mime'

export type { UrlParts }

export interface NormalizedEntry {
  index: number
  raw: HarEntry
  startedAt: number
  method: string
  url: UrlParts
  status: number
  statusText: string
  mimeType: string
  resourceType: string
  initiatorType: string
  time: number
  timings: Required<
    Pick<HarTimings, 'blocked' | 'dns' | 'ssl' | 'connect' | 'send' | 'wait' | 'receive'>
  >
  timingsRaw: HarTimings
  requestHeaders: HarHeader[]
  requestCookies: HarCookie[]
  queryString: HarQueryString[]
  responseHeaders: HarHeader[]
  responseCookies: HarCookie[]
  hasPostData: boolean
  postDataText: string
  postDataMimeType: string
  bodyText: string
  bodySize: number
  transferSize: number
  headersSize: number
  serverIPAddress: string
  connection: string
  pageref: string
  error: string
  redirectURL: string
  encoding: string
  initiatorUrl: string
  webSocketMessages?: HarWebSocketMessage[]
}

export interface NormalizedHar {
  fileName: string
  fileSize: number
  creator: { name: string; version: string }
  browser?: { name: string; version: string }
  version: string
  pages: { id: string; title: string; startedAt: number }[]
  entries: NormalizedEntry[]
  startTime: number
  endTime: number
  raw: HarDoc
}

function toNumber(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function toStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

function toArr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}

function pickHeaders(
  list: unknown,
  filterOut = ['content-length', 'content-encoding', 'transfer-encoding'],
): HarHeader[] {
  return toArr<Record<string, unknown>>(list)
    .map((h) => ({
      name: toStr(h.name),
      value: toStr(h.value),
      comment: h.comment !== undefined ? toStr(h.comment) : undefined,
    }))
    .filter((h) => h.name !== '' && !filterOut.includes(h.name.toLowerCase()))
}

export function parseHar(rawText: string, fileName: string, fileSize: number): NormalizedHar {
  let raw: HarDoc
  try {
    raw = JSON.parse(rawText) as HarDoc
  } catch (e) {
    throw new Error(`Invalid JSON in "${fileName}": ${e instanceof Error ? e.message : 'parse error'}`)
  }
  const log = raw?.log
  if (!log || !Array.isArray(log.entries)) {
    throw new Error(`"${fileName}" is not a valid HAR file (missing log.entries)`)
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
      status: toNumber(response.status, 0),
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
      queryString: toArr<Record<string, unknown>>(request.queryString).map((q) => ({
        name: toStr(q.name),
        value: toStr(q.value),
      })),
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

  const starts = entries.filter((e) => e.startedAt > 0).map((e) => e.startedAt)
  const startTime = starts.length ? Math.min(...starts) : 0
  const endTime = starts.length ? Math.max(...starts) : 0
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
