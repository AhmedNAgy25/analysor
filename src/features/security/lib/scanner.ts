import type { NormalizedEntry, HarHeader } from '../../../shared/types/har'
import type { SecurityAuditResult, SecurityFinding } from './types'
import {
  isAlreadyRedacted,
  isSensitiveHeader,
  isSensitiveParam,
  containsSecret,
  isResponseSecretKey,
  textContainsSecret,
} from './patterns'

function truncateSnippet(val: string): string {
  return val.slice(0, 15) + (val.length > 15 ? '…' : '')
}

function scanHeaders(
  headers: HarHeader[],
  location: 'Request Header' | 'Response Header',
  e: NormalizedEntry,
  findings: SecurityFinding[],
): number {
  let count = 0
  for (const h of headers) {
    const isResponseCookie = location === 'Response Header' && h.name.toLowerCase() === 'set-cookie'
    if ((isResponseCookie && !isAlreadyRedacted(h.value)) || isSensitiveHeader(h.name, h.value)) {
      count++
      findings.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        location,
        name: h.name,
        valueSnippet: truncateSnippet(h.value),
      })
    }
  }
  return count
}

function scanCookies(e: NormalizedEntry, findings: SecurityFinding[]): number {
  const unredactedCookies = [...e.requestCookies, ...e.responseCookies].filter(
    (c) => !isAlreadyRedacted(c.value),
  )
  if (unredactedCookies.length === 0) return 0

  const count = unredactedCookies.length
  findings.push({
    entryIndex: e.index,
    method: e.method,
    url: e.url.full,
    location: 'Cookie',
    name: `${count} cookie(s)`,
    valueSnippet: unredactedCookies.map((c) => c.name).join(', ') || 'Response Cookies',
  })
  return count
}

function scanQueryParams(e: NormalizedEntry, findings: SecurityFinding[]): number {
  let count = 0
  for (const q of e.queryString) {
    if (isSensitiveParam(q.name, q.value)) {
      count++
      findings.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        location: 'Query Parameter',
        name: q.name,
        valueSnippet: truncateSnippet(q.value),
      })
    }
  }
  return count
}

function checkObjectForSecrets(obj: Record<string, unknown>): boolean {
  for (const k of Object.keys(obj)) {
    const v = obj[k]
    if (typeof v === 'string') {
      if (isSensitiveParam(k, v) || isSensitiveHeader(k, v) || containsSecret(v)) {
        if (!isAlreadyRedacted(v)) return true
      }
    } else if (typeof v === 'object' && v !== null) {
      if (checkObjectForSecrets(v as Record<string, unknown>)) return true
    }
  }
  return false
}

function scanPayload(e: NormalizedEntry, findings: SecurityFinding[]): number {
  if (!e.hasPostData || !e.postDataText) return 0

  const lower = e.postDataText.toLowerCase()
  const hasSensitiveKeywords =
    lower.includes('password') ||
    lower.includes('secret') ||
    lower.includes('token') ||
    lower.includes('client_secret') ||
    lower.includes('access_token') ||
    lower.includes('bearer') ||
    containsSecret(e.postDataText)

  if (!hasSensitiveKeywords) return 0

  let hasUnredactedSecret = false
  try {
    const bodyObj = JSON.parse(e.postDataText) as Record<string, unknown>
    hasUnredactedSecret = checkObjectForSecrets(bodyObj)
  } catch {
    hasUnredactedSecret = !isAlreadyRedacted(e.postDataText)
  }

  if (hasUnredactedSecret) {
    findings.push({
      entryIndex: e.index,
      method: e.method,
      url: e.url.full,
      location: 'Payload',
      name: 'Sensitive payload data',
      valueSnippet: 'Contains credential/token/secret payload',
    })
    return 1
  }

  return 0
}

/** Cheap pre-check so large captures only JSON-parse bodies that might hold a credential. */
const RESPONSE_SECRET_HINT = /token|secret|password|jwt|api[_-]?key|private[_-]?key|AKIA|ghp_|github_pat_|sk[-_]|AIza|xox[bpras]-|eyJ/i

function responseObjectHasSecret(value: unknown): boolean {
  if (typeof value === 'string') return containsSecret(value) || textContainsSecret(value)
  if (!value || typeof value !== 'object') return false
  return Object.entries(value as Record<string, unknown>).some(([k, v]) =>
    typeof v === 'string' && v !== '' && isResponseSecretKey(k) && !isAlreadyRedacted(v) ? true : responseObjectHasSecret(v),
  )
}

/** Flags response bodies that hand back credentials, e.g. a login returning an access token. */
function scanResponseBody(e: NormalizedEntry, findings: SecurityFinding[]): number {
  if (!e.bodyText || e.encoding === 'base64' || !RESPONSE_SECRET_HINT.test(e.bodyText)) return 0
  let found: boolean
  try {
    found = responseObjectHasSecret(JSON.parse(e.bodyText))
  } catch {
    found = textContainsSecret(e.bodyText)
  }
  if (!found) return 0
  findings.push({
    entryIndex: e.index,
    method: e.method,
    url: e.url.full,
    location: 'Response Body',
    name: 'Credential in response',
    valueSnippet: 'Response returns a token, key or secret',
  })
  return 1
}

export function scanHarForSecrets(entries: NormalizedEntry[]): SecurityAuditResult {
  const findings: SecurityFinding[] = []
  let authHeadersCount = 0
  let cookiesCount = 0
  let queryTokensCount = 0
  let bodySecretsCount = 0

  for (const e of entries) {
    authHeadersCount += scanHeaders(e.requestHeaders, 'Request Header', e, findings)
    authHeadersCount += scanHeaders(e.responseHeaders, 'Response Header', e, findings)
    cookiesCount += scanCookies(e, findings)
    queryTokensCount += scanQueryParams(e, findings)
    bodySecretsCount += scanPayload(e, findings)
    bodySecretsCount += scanResponseBody(e, findings)
  }

  return {
    totalFindings: findings.length,
    authHeadersCount,
    cookiesCount,
    queryTokensCount,
    bodySecretsCount,
    findings,
  }
}
