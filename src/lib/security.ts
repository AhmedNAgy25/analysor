import type { HarDoc, HarEntry } from '../types/har'
import type { NormalizedEntry } from './har'

export interface SecurityFinding {
  entryIndex: number
  method: string
  url: string
  location: 'Request Header' | 'Response Header' | 'Query Parameter' | 'Cookie' | 'Payload'
  name: string
  valueSnippet: string
}

export interface SecurityAuditResult {
  totalFindings: number
  authHeadersCount: number
  cookiesCount: number
  queryTokensCount: number
  bodySecretsCount: number
  findings: SecurityFinding[]
}

const SENSITIVE_HEADER_EXACT = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'x-auth-token',
  'x-access-token',
  'x-secret-key',
  'api-key',
  'session-token',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'x-xsrf-token',
  'x-session-id',
  'x-okta-session-id',
  'stripe-signature',
  'amazon-api-key',
  'x-amz-security-token',
])

const SENSITIVE_PARAM_NAMES = new Set([
  'token',
  'access_token',
  'id_token',
  'refresh_token',
  'api_key',
  'apikey',
  'secret',
  'client_secret',
  'password',
  'pass',
  'pwd',
  'auth',
  'session',
  'key',
  'code',
  'signature',
  'sig',
  'bearer',
  'credential',
  'jwt',
  'x-amz-credential',
  'x-amz-signature',
  'x-amz-security-token',
])

const JWT_REGEX = /^eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_=]*$/

function isAlreadyRedacted(val?: string): boolean {
  if (!val) return false
  return (
    val === '[REDACTED]' ||
    val === 'Bearer [REDACTED]' ||
    val.includes('[REDACTED]') ||
    val.includes('%5BREDACTED%5D')
  )
}

function isSensitiveHeader(name: string, value?: string): boolean {
  if (isAlreadyRedacted(value)) return false
  const lower = name.toLowerCase()
  if (SENSITIVE_HEADER_EXACT.has(lower)) return true
  if (
    lower.includes('auth') ||
    lower.includes('token') ||
    lower.includes('secret') ||
    lower.includes('credential') ||
    lower.includes('bearer')
  ) {
    return true
  }
  if (value && (value.startsWith('Bearer ') || value.startsWith('Basic ') || JWT_REGEX.test(value.trim()))) {
    return true
  }
  return false
}

function isSensitiveParam(name: string, value?: string): boolean {
  if (isAlreadyRedacted(value)) return false
  const lower = name.toLowerCase()
  if (SENSITIVE_PARAM_NAMES.has(lower)) return true
  return (
    lower.includes('token') ||
    lower.includes('secret') ||
    lower.includes('password') ||
    lower.includes('auth') ||
    lower.includes('key')
  )
}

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
        lower.includes('bearer')

      if (hasSensitiveKeywords) {
        let hasUnredactedSecret = false
        try {
          const bodyObj = JSON.parse(e.postDataText) as Record<string, unknown>
          const checkUnredacted = (obj: Record<string, unknown>) => {
            for (const k of Object.keys(obj)) {
              const v = obj[k]
              if (typeof v === 'string') {
                if (isSensitiveParam(k, v) || isSensitiveHeader(k, v)) {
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

export function redactHarDoc(rawHar: HarDoc): HarDoc {
  const cloned = JSON.parse(JSON.stringify(rawHar)) as HarDoc
  if (!cloned.log?.entries) return cloned

  for (const entry of cloned.log.entries as HarEntry[]) {
    // 1. Redact request headers
    if (Array.isArray(entry.request?.headers)) {
      for (const h of entry.request.headers) {
        if (isSensitiveHeader(h.name, h.value)) {
          h.value = h.value.startsWith('Bearer ') ? 'Bearer [REDACTED]' : '[REDACTED]'
        }
      }
    }

    // 2. Redact response headers
    if (Array.isArray(entry.response?.headers)) {
      for (const h of entry.response.headers) {
        if (isSensitiveHeader(h.name, h.value) || h.name.toLowerCase() === 'set-cookie') {
          h.value = '[REDACTED]'
        }
      }
    }

    // 3. Redact request cookies
    if (Array.isArray(entry.request?.cookies)) {
      for (const c of entry.request.cookies) {
        c.value = '[REDACTED]'
      }
    }

    // 4. Redact response cookies
    if (Array.isArray(entry.response?.cookies)) {
      for (const c of entry.response.cookies) {
        c.value = '[REDACTED]'
      }
    }

    // 5. Redact query string & update raw request.url
    if (Array.isArray(entry.request?.queryString)) {
      for (const q of entry.request.queryString) {
        if (isSensitiveParam(q.name)) {
          q.value = '[REDACTED]'
        }
      }
    }

    if (entry.request?.url) {
      entry.request.url = redactUrlString(entry.request.url)
    }

    // 6. Redact postData payload
    if (entry.request?.postData?.text) {
      const mime = entry.request.postData.mimeType || ''
      const text = entry.request.postData.text

      if (mime.includes('x-www-form-urlencoded') || text.includes('&') && text.includes('=')) {
        entry.request.postData.text = redactFormUrlEncoded(text)
      } else {
        try {
          const bodyObj = JSON.parse(text) as Record<string, unknown>
          redactObject(bodyObj)
          entry.request.postData.text = JSON.stringify(bodyObj, null, 2)
        } catch {
          // Regex fallback
          entry.request.postData.text = text.replace(
            /("(?:password|secret|token|accessToken|client_secret|privateKey)"\s*:\s*")[^"]+"/gi,
            '$1[REDACTED]"',
          )
        }
      }
    }
  }

  return cloned
}

function redactUrlString(urlStr: string): string {
  try {
    const u = new URL(urlStr)
    let modified = false
    u.searchParams.forEach((_, key) => {
      if (isSensitiveParam(key)) {
        u.searchParams.set(key, '[REDACTED]')
        modified = true
      }
    })
    return modified ? u.toString() : urlStr
  } catch {
    // Regex fallback for relative/partial URLs
    return urlStr.replace(
      /([?&](?:token|access_token|api_key|secret|password|auth|key|sig|signature|code)=)[^&]+/gi,
      '$1[REDACTED]',
    )
  }
}

function redactFormUrlEncoded(formStr: string): string {
  try {
    const params = new URLSearchParams(formStr)
    let modified = false
    params.forEach((_, key) => {
      if (isSensitiveParam(key)) {
        params.set(key, '[REDACTED]')
        modified = true
      }
    })
    return modified ? params.toString() : formStr
  } catch {
    return formStr.replace(
      /((?:password|secret|token|client_secret|access_token|code)=)[^&]+/gi,
      '$1[REDACTED]',
    )
  }
}

function redactObject(obj: Record<string, unknown>) {
  if (!obj || typeof obj !== 'object') return
  for (const key of Object.keys(obj)) {
    const val = obj[key]
    if (isSensitiveParam(key) && typeof val === 'string') {
      obj[key] = '[REDACTED]'
    } else if (typeof val === 'string' && (val.startsWith('Bearer ') || JWT_REGEX.test(val.trim()))) {
      obj[key] = '[REDACTED]'
    } else if (typeof val === 'object' && val !== null) {
      redactObject(val as Record<string, unknown>)
    }
  }
}
