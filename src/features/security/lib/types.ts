export type SecuritySeverity = 'high' | 'medium' | 'low'

export interface SecurityFinding {
  /** First entry in which this value was seen. */
  entryIndex: number
  method: string
  url: string
  location: 'Request Header' | 'Response Header' | 'Query Parameter' | 'Cookie' | 'Payload' | 'Response Body'
  name: string
  valueSnippet: string
  severity: SecuritySeverity
  /** How many times the same value was seen in the capture. */
  occurrences: number
}

/** All counts are of distinct findings: a token sent on 50 requests counts once. */
export interface SecurityAuditResult {
  totalFindings: number
  highSeverityCount: number
  authHeadersCount: number
  cookiesCount: number
  queryTokensCount: number
  bodySecretsCount: number
  /** Most harmful first. */
  findings: SecurityFinding[]
}
