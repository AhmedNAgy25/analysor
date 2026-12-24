import type { HarDoc, HarEntry } from '../../../shared/types/har'
import { isResponseSecretKey, isSensitiveHeader, isSensitiveParam, JWT_REGEX, redactSecretsInText } from './patterns'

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
        if (isSensitiveParam(q.name, q.value)) {
          q.value = '[REDACTED]'
        }
      }
    }

    if (entry.request?.url) {
      entry.request.url = redactUrlString(entry.request.url)
    }

    // 6. Redact postData payload
    if (entry.request?.postData?.text) {
      entry.request.postData.text = redactRequestBody(entry.request.postData.text, entry.request.postData.mimeType || '')
    }

    // 7. Redact response body (e.g. a login response that returns tokens)
    const content = entry.response?.content
    if (content?.text && content.encoding !== 'base64') {
      content.text = redactResponseBody(content.text)
    }
  }

  return cloned
}

function redactRequestBody(text: string, mime: string): string {
  try {
    const bodyObj = JSON.parse(text) as Record<string, unknown>
    redactObject(bodyObj)
    return JSON.stringify(bodyObj, null, 2)
  } catch {
    if (mime.includes('x-www-form-urlencoded') || (text.includes('&') && text.includes('='))) {
      return redactSecretsInText(redactFormUrlEncoded(text))
    }
    return redactSecretsInText(
      text.replace(/("(?:password|secret|token|accessToken|client_secret|privateKey)"\s*:\s*")[^"]+"/gi, '$1[REDACTED]"'),
    )
  }
}

/** Response bodies use the stricter key list so ordinary fields (author, keywords) survive. */
function redactResponseBody(text: string): string {
  try {
    const parsed = JSON.parse(text) as unknown
    return JSON.stringify(redactResponseValue(parsed))
  } catch {
    return redactSecretsInText(text)
  }
}

function redactResponseValue(value: unknown, key = ''): unknown {
  if (typeof value === 'string') {
    return value !== '' && isResponseSecretKey(key) ? '[REDACTED]' : redactSecretsInText(value)
  }
  if (Array.isArray(value)) return value.map((v) => redactResponseValue(v))
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = redactResponseValue(v, k)
    return out
  }
  return value
}

function redactUrlString(urlStr: string): string {
  try {
    const u = new URL(urlStr)
    let modified = false
    u.searchParams.forEach((value, key) => {
      if (isSensitiveParam(key, value)) {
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
    } else if (typeof val === 'string') {
      // Catch keys and tokens stored under innocent names, e.g. {"aws": "AKIA..."}
      obj[key] = redactSecretsInText(val)
    } else if (typeof val === 'object' && val !== null) {
      redactObject(val as Record<string, unknown>)
    }
  }
}
