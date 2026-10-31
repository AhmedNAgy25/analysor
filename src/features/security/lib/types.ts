export interface SecurityFinding {
  entryIndex: number
  method: string
  url: string
  location: 'Request Header' | 'Response Header' | 'Query Parameter' | 'Cookie' | 'Payload' | 'Response Body'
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
