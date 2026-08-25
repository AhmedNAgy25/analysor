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

export function isAlreadyRedacted(val?: string): boolean {
  if (!val) return false
  return (
    val === '[REDACTED]' ||
    val === 'Bearer [REDACTED]' ||
    val.includes('[REDACTED]') ||
    val.includes('%5BREDACTED%5D')
  )
}

export function isSensitiveHeader(name: string, value?: string): boolean {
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

export function isSensitiveParam(name: string, value?: string): boolean {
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
