import type { NormalizedEntry, HarHeader } from '../../../shared/types/har'
import type { SecurityAuditResult, SecurityFinding } from './types'
import { listExposedCookies } from './cookies'
import { compareFindings, rateFinding } from './severity'
import {
  isAlreadyRedacted,
  isSensitiveHeader,
  isSensitiveParam,
  containsSecret,
  isResponseSecretKey,
  textContainsSecret,
} from './patterns'

interface Sighting {
  location: SecurityFinding['location']
  name: string
  /** Used to merge identical findings and rate them; never reported. */
  value: string
  valueSnippet: string
}

class FindingCollector {
  private readonly byKey = new Map<string, SecurityFinding>()

  add(e: NormalizedEntry, { location, name, value, valueSnippet }: Sighting): void {
    const key = JSON.stringify([location, name, value, valueSnippet])
    const existing = this.byKey.get(key)
    if (existing) {
      existing.occurrences++
      return
    }
    this.byKey.set(key, {
      entryIndex: e.index,
      method: e.method,
      url: e.url.full,
      location,
      name,
      valueSnippet,
      severity: rateFinding(location, name, value),
      occurrences: 1,
    })
  }

  sorted(): SecurityFinding[] {
    return [...this.byKey.values()].sort(compareFindings)
  }
}

function truncateSnippet(val: string): string {
  return val.slice(0, 15) + (val.length > 15 ? '…' : '')
}

function scanHeaders(
  headers: HarHeader[],
  location: 'Request Header' | 'Response Header',
  e: NormalizedEntry,
  out: FindingCollector,
): void {
  for (const h of headers) {
    // Cookies are reported one by one by scanCookies
    if (['cookie', 'set-cookie'].includes(h.name.toLowerCase())) continue
    if (isSensitiveHeader(h.name, h.value)) {
      out.add(e, { location, name: h.name, value: h.value, valueSnippet: truncateSnippet(h.value) })
    }
  }
}

function scanCookies(e: NormalizedEntry, out: FindingCollector): void {
  for (const c of listExposedCookies(e)) {
    const valueSnippet = c.direction === 'sent' ? 'Sent by the browser' : 'Set by the server'
    out.add(e, { location: 'Cookie', name: c.name, value: c.value, valueSnippet })
  }
}

function scanQueryParams(e: NormalizedEntry, out: FindingCollector): void {
  for (const q of e.queryString) {
    if (isSensitiveParam(q.name, q.value)) {
      out.add(e, {
        location: 'Query Parameter',
        name: q.name,
        value: q.value,
        valueSnippet: truncateSnippet(q.value),
      })
    }
  }
}

/** The endpoint a body belongs to, so repeated calls to it count as one finding. */
function endpointOf(e: NormalizedEntry): string {
  return `${e.method} ${e.url.full.split('?')[0]}`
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

function scanPayload(e: NormalizedEntry, out: FindingCollector): void {
  if (!e.hasPostData || !e.postDataText) return

  const lower = e.postDataText.toLowerCase()
  const hasSensitiveKeywords =
    lower.includes('password') ||
    lower.includes('secret') ||
    lower.includes('token') ||
    lower.includes('client_secret') ||
    lower.includes('access_token') ||
    lower.includes('bearer') ||
    containsSecret(e.postDataText)

  if (!hasSensitiveKeywords) return

  let hasUnredactedSecret = false
  try {
    const bodyObj = JSON.parse(e.postDataText) as Record<string, unknown>
    hasUnredactedSecret = checkObjectForSecrets(bodyObj)
  } catch {
    hasUnredactedSecret = !isAlreadyRedacted(e.postDataText)
  }

  if (hasUnredactedSecret) {
    out.add(e, {
      location: 'Payload',
      name: 'Sensitive payload data',
      value: endpointOf(e),
      valueSnippet: 'Contains credential/token/secret payload',
    })
  }
}

/** Cheap pre-check so large captures only JSON-parse bodies that might hold a credential. */
const RESPONSE_SECRET_HINT = /token|secret|password|jwt|api[_-]?key|private[_-]?key|AKIA|ghp_|gh[sru]_|github_pat_|sk[-_]|AIza|xox[bpras]-|eyJ/i

function responseObjectHasSecret(value: unknown): boolean {
  if (typeof value === 'string') return containsSecret(value) || textContainsSecret(value)
  if (!value || typeof value !== 'object') return false
  return Object.entries(value as Record<string, unknown>).some(([k, v]) =>
    typeof v === 'string' && v !== '' && isResponseSecretKey(k) && !isAlreadyRedacted(v) ? true : responseObjectHasSecret(v),
  )
}

/** Flags response bodies that hand back credentials, e.g. a login returning an access token. */
function scanResponseBody(e: NormalizedEntry, out: FindingCollector): void {
  if (!e.bodyText || e.encoding === 'base64' || !RESPONSE_SECRET_HINT.test(e.bodyText)) return
  let found: boolean
  try {
    found = responseObjectHasSecret(JSON.parse(e.bodyText))
  } catch {
    found = textContainsSecret(e.bodyText)
  }
  if (found) {
    out.add(e, {
      location: 'Response Body',
      name: 'Credential in response',
      value: endpointOf(e),
      valueSnippet: 'Response returns a token, key or secret',
    })
  }
}

export function scanHarForSecrets(entries: NormalizedEntry[]): SecurityAuditResult {
  const out = new FindingCollector()

  for (const e of entries) {
    scanHeaders(e.requestHeaders, 'Request Header', e, out)
    scanHeaders(e.responseHeaders, 'Response Header', e, out)
    scanCookies(e, out)
    scanQueryParams(e, out)
    scanPayload(e, out)
    scanResponseBody(e, out)
  }

  const findings = out.sorted()
  const countIn = (...locations: SecurityFinding['location'][]): number =>
    findings.filter((f) => locations.includes(f.location)).length

  return {
    totalFindings: findings.length,
    highSeverityCount: findings.filter((f) => f.severity === 'high').length,
    authHeadersCount: countIn('Request Header', 'Response Header'),
    cookiesCount: countIn('Cookie'),
    queryTokensCount: countIn('Query Parameter'),
    bodySecretsCount: countIn('Payload', 'Response Body'),
    findings,
  }
}
