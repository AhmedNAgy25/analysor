export const SENSITIVE_HEADER_EXACT = new Set([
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

export const SENSITIVE_PARAM_NAMES = new Set([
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

export const JWT_REGEX = /^eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_=]*$/

export const SECRET_REGEXES: RegExp[] = [
  /ghp_[A-Za-z0-9]{36,}/,
  /gho_[A-Za-z0-9]{36,}/,
  /github_pat_[A-Za-z0-9_]{22,}/,
  /sk-(proj-)?[A-Za-z0-9]{20,}/,
  /sk_live_[A-Za-z0-9]{24,}/,
  /AKIA[0-9A-Z]{16}/,
  /AIza[0-9A-Za-z-_]{35}/,
  /xox[bpras]-[0-9A-Za-z-]{10,}/,
]

/**
 * Key names that mark a credential inside a response body. Deliberately stricter
 * than SENSITIVE_PARAM_NAMES: response JSON is full of fields like `author` or
 * `keywords` that substring matching would flag. Compared without case, `_` or `-`.
 */
const RESPONSE_SECRET_KEYS = new Set([
  'token', 'accesstoken', 'refreshtoken', 'idtoken', 'authtoken', 'sessiontoken', 'bearertoken',
  'jwt', 'apikey', 'clientsecret', 'secret', 'secretkey', 'password', 'privatekey',
])

export function isResponseSecretKey(name: string): boolean {
  return RESPONSE_SECRET_KEYS.has(name.toLowerCase().replace(/[_-]/g, ''))
}

/** A JWT appearing anywhere inside a longer string (JWT_REGEX only matches a whole value). */
const JWT_ANYWHERE = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/
const SECRETS_ANYWHERE: RegExp[] = [...SECRET_REGEXES, JWT_ANYWHERE]

/** True when free text contains a recognisable key or token, wherever it sits. */
export function textContainsSecret(text: string): boolean {
  return SECRETS_ANYWHERE.some((r) => r.test(text))
}

/** Replaces every recognisable key or token inside free text with [REDACTED]. */
export function redactSecretsInText(text: string): string {
  return SECRETS_ANYWHERE.reduce((out, r) => out.replace(new RegExp(r.source, 'g'), '[REDACTED]'), text)
}

export function containsSecret(value: string): boolean {
  if (!value || isAlreadyRedacted(value)) return false
  return SECRET_REGEXES.some((r) => r.test(value)) || JWT_REGEX.test(value.trim())
}

export function isAlreadyRedacted(val?: string): boolean {
  if (!val) return false
  return (
    val === '[REDACTED]' ||
    val === 'Bearer [REDACTED]' ||
    val.includes('[REDACTED]') ||
    val.includes('%5BREDACTED%5D')
  )
}

const HEADER_SENSITIVE_WORDS = new Set([
  'auth',
  'token',
  'secret',
  'credential',
  'credentials',
  'bearer',
])

const PARAM_SENSITIVE_WORDS = new Set(['token', 'secret', 'password', 'auth', 'key'])

/**
 * Splits a header or parameter name into lowercase words on camelCase boundaries
 * and non-letter separators so `api_key`, `apiKey`, `APIKey`, and `x-auth-token`
 * match by word rather than substring.
 */
function hasSensitiveWord(name: string, words: ReadonlySet<string>): boolean {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((word) => word !== '' && words.has(word))
}

export function isSensitiveHeader(name: string, value?: string): boolean {
  if (isAlreadyRedacted(value)) return false
  const lower = name.toLowerCase()
  if (SENSITIVE_HEADER_EXACT.has(lower)) return true
  if (lower === ':authority' || lower === 'access-control-allow-credentials') return false
  if (hasSensitiveWord(name, HEADER_SENSITIVE_WORDS)) {
    return true
  }
  if (value && (value.startsWith('Bearer ') || value.startsWith('Basic ') || containsSecret(value))) {
    return true
  }
  if (value && containsSecret(value)) {
    return true
  }
  return false
}

export function isSensitiveParam(name: string, value?: string): boolean {
  if (isAlreadyRedacted(value)) return false
  const lower = name.toLowerCase()
  if (SENSITIVE_PARAM_NAMES.has(lower)) return true
  if (hasSensitiveWord(name, PARAM_SENSITIVE_WORDS)) {
    return true
  }
  if (value && containsSecret(value)) {
    return true
  }
  return false
}
