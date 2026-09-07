import type { HarDoc, HarEntry } from '../../../shared/types/har'
import { isSensitiveHeader, isSensitiveParam, JWT_REGEX } from './patterns'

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

      try {
        const bodyObj = JSON.parse(text) as Record<string, unknown>
        redactObject(bodyObj)
        entry.request.postData.text = JSON.stringify(bodyObj, null, 2)
      } catch {
        if (mime.includes('x-www-form-urlencoded') || (text.includes('&') && text.includes('='))) {
          entry.request.postData.text = redactFormUrlEncoded(text)
        } else {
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
