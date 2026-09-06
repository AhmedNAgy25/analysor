import type { NormalizedEntry } from '../har'
import type { SecurityAuditResult, SecurityFinding } from './types'
import { isAlreadyRedacted, isSensitiveHeader, isSensitiveParam, containsSecret } from './patterns'

export function scanHarForSecrets(entries: NormalizedEntry[]): SecurityAuditResult {
  const findings: SecurityFinding[] = []
  let authHeadersCount = 0
  let cookiesCount = 0
  let queryTokensCount = 0
  let bodySecretsCount = 0

  for (const e of entries) {
    // Check request headers
    for (const h of e.requestHeaders) {
      if (isSensitiveHeader(h.name, h.value)) {
        authHeadersCount++
        findings.push({
          entryIndex: e.index,
          method: e.method,
          url: e.url.full,
          location: 'Request Header',
          name: h.name,
          valueSnippet: h.value.slice(0, 15) + (h.value.length > 15 ? '…' : ''),
        })
      }
    }

    // Check response headers for Set-Cookie or custom auth headers
    for (const h of e.responseHeaders) {
      if (
        (h.name.toLowerCase() === 'set-cookie' && !isAlreadyRedacted(h.value)) ||
        isSensitiveHeader(h.name, h.value)
      ) {
        authHeadersCount++
        findings.push({
          entryIndex: e.index,
          method: e.method,
          url: e.url.full,
          location: 'Response Header',
          name: h.name,
          valueSnippet: h.value.slice(0, 15) + (h.value.length > 15 ? '…' : ''),
        })
      }
    }

    // Check request & response cookies
    const unredactedCookies = [...e.requestCookies, ...e.responseCookies].filter(
      (c) => !isAlreadyRedacted(c.value),
    )
    if (unredactedCookies.length > 0) {
      const count = unredactedCookies.length
      cookiesCount += count
      findings.push({
        entryIndex: e.index,
        method: e.method,
        url: e.url.full,
        location: 'Cookie',
        name: `${count} cookie(s)`,
        valueSnippet: unredactedCookies.map((c) => c.name).join(', ') || 'Response Cookies',
      })
    }

    // Check query params
    for (const q of e.queryString) {
      if (isSensitiveParam(q.name, q.value)) {
        queryTokensCount++
        findings.push({
          entryIndex: e.index,
          method: e.method,
          url: e.url.full,
          location: 'Query Parameter',
          name: q.name,
          valueSnippet: q.value.slice(0, 15) + (q.value.length > 15 ? '…' : ''),
        })
      }
    }

    // Check post data / body
    if (e.hasPostData && e.postDataText) {
      const lower = e.postDataText.toLowerCase()
      const hasSensitiveKeywords =
        lower.includes('password') ||
        lower.includes('secret') ||
        lower.includes('token') ||
        lower.includes('client_secret') ||
        lower.includes('access_token') ||
        lower.includes('bearer') ||
        containsSecret(e.postDataText)

      if (hasSensitiveKeywords) {
        let hasUnredactedSecret = false
        try {
          const bodyObj = JSON.parse(e.postDataText) as Record<string, unknown>
          const checkUnredacted = (obj: Record<string, unknown>) => {
            for (const k of Object.keys(obj)) {
              const v = obj[k]
              if (typeof v === 'string') {
                if (isSensitiveParam(k, v) || isSensitiveHeader(k, v) || containsSecret(v)) {
                  if (!isAlreadyRedacted(v)) hasUnredactedSecret = true
                }
              } else if (typeof v === 'object' && v !== null) {
                checkUnredacted(v as Record<string, unknown>)
              }
            }
          }
          checkUnredacted(bodyObj)
        } catch {
          if (!isAlreadyRedacted(e.postDataText)) {
            hasUnredactedSecret = true
          }
        }

        if (hasUnredactedSecret) {
          bodySecretsCount++
          findings.push({
            entryIndex: e.index,
            method: e.method,
            url: e.url.full,
            location: 'Payload',
            name: 'Sensitive payload data',
            valueSnippet: 'Contains credential/token/secret payload',
          })
        }
      }
    }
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
