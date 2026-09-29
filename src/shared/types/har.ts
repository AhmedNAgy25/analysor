export interface HarNameValue {
  name: string
  value: string
  comment?: string
}

export interface HarCookie {
  name: string
  value: string
  path?: string
  domain?: string
  expires?: string
  httpOnly?: boolean
  secure?: boolean
  comment?: string
  sameSite?: string
}

export interface HarHeader extends HarNameValue {}

export interface HarQueryString extends HarNameValue {}

export interface HarPostData {
  mimeType: string
  text?: string
  params?: HarNameValue[]
  comment?: string
}

export interface HarContent {
  size: number
  compression?: number
  mimeType: string
  text?: string
  encoding?: string
  comment?: string
}

export interface HarRequest {
  method: string
  url: string
  httpVersion: string
  cookies: HarCookie[]
  headers: HarHeader[]
  queryString: HarQueryString[]
  postData?: HarPostData
  headersSize: number
  bodySize: number
  comment?: string
}

export interface HarResponse {
  status: number
  statusText: string
  httpVersion: string
  cookies: HarCookie[]
  headers: HarHeader[]
  content: HarContent
  redirectURL: string
  headersSize: number
  bodySize: number
  _transferSize?: number
  _error?: string
  comment?: string
}

export interface HarTimings {
  blocked?: number
  dns?: number
  ssl?: number
  connect?: number
  send?: number
  wait?: number
  receive?: number
  _blocked_queueing?: number
  _workerStart?: number
  _workerReady?: number
  _workerFetchStart?: number
  _workerRespondWithSettled?: number
  comment?: string
}

export interface HarCacheEntry {
  expires?: string
  lastAccess?: string
  etag?: string
  hitCount: number
  comment?: string
}

export interface HarCache {
  beforeRequest?: HarCacheEntry
  afterRequest?: HarCacheEntry
  comment?: string
}

export interface HarStackFrame {
  functionName?: string
  url: string
  lineNumber?: number
  columnNumber?: number
}

export interface HarInitiator {
  type: string
  stack?: { callFrames: HarStackFrame[] }
  url?: string
  lineNumber?: number
  columnNumber?: number
}

export interface HarWebSocketMessage {
  type: 'send' | 'receive' | string
  time: number
  opcode: number
  data: string
}

export interface HarEntry {
  pageref?: string
  startedDateTime: string
  time: number
  request: HarRequest
  response: HarResponse
  cache: HarCache
  timings: HarTimings
  serverIPAddress?: string
  connection?: string
  comment?: string
  _initiator?: HarInitiator
  _priority?: string
  _resourceType?: string
  _connectionId?: string
  _servedFromCache?: boolean
  _webSocketMessages?: HarWebSocketMessage[]
}

export interface HarPage {
  startedDateTime: string
  id: string
  title: string
  pageTimings: {
    onContentLoad?: number
    onLoad?: number
    comment?: string
  }
  comment?: string
}

export interface HarLog {
  version: string
  creator: { name: string; version: string; comment?: string }
  browser?: { name: string; version: string; comment?: string }
  pages?: HarPage[]
  entries: HarEntry[]
  comment?: string
}

export interface HarDoc {
  log: HarLog
}

import type { UrlParts } from '../lib/url.js'

export interface ParseLimits {
  /** Refuse raw HAR text larger than this (approx. bytes). */
  maxBytes?: number
  /** Refuse captures with more entries than this. */
  maxEntries?: number
}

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

