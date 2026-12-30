import type { SecurityFinding, SecuritySeverity } from './types'
import { containsSecret } from './patterns'

const CREDENTIAL_NAME =
  /^(?:proxy-)?authorization$|api[-_]?key|(?:access|refresh|id|auth|session|bearer)[-_]?token|^token$|session|secret|passw|^pwd$|jwt|^sid$|[._-]sid$|logged_in/i
const ANTI_FORGERY_NAME = /csrf|xsrf/i

const RANK: Record<SecuritySeverity, number> = { high: 0, medium: 1, low: 2 }
const LOCATION_RANK: Record<SecurityFinding['location'], number> = {
  Payload: 0,
  'Response Body': 1,
  'Request Header': 2,
  'Query Parameter': 3,
  Cookie: 4,
  'Response Header': 5,
}

/** Rates how much harm a leaked value could do: can someone sign in or act with it? */
export function rateFinding(
  location: SecurityFinding['location'],
  name: string,
  value: string,
): SecuritySeverity {
  if (location === 'Payload' || location === 'Response Body') return 'high'
  if (containsSecret(value.replace(/^(?:Bearer|Basic)\s+/i, ''))) return 'high'
  if (ANTI_FORGERY_NAME.test(name)) return 'low'
  if (CREDENTIAL_NAME.test(name)) return 'high'
  return location === 'Cookie' ? 'low' : 'medium'
}

export function meetsSeverityThreshold(severity: SecuritySeverity, threshold: SecuritySeverity): boolean {
  return RANK[severity] <= RANK[threshold]
}

/** Most harmful first; capture order is kept within the same rank. */
export function compareFindings(a: SecurityFinding, b: SecurityFinding): number {
  return RANK[a.severity] - RANK[b.severity] || LOCATION_RANK[a.location] - LOCATION_RANK[b.location]
}
