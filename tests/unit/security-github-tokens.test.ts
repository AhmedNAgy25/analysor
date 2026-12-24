import { describe, expect, it } from 'vitest'
import { parseHar } from '../../src/features/ingest/lib/har'
import { containsSecret, isSensitiveHeader, isSensitiveParam, redactSecretsInText } from '../../src/features/security/lib/patterns'
import { redactHarDoc, scanHarForSecrets } from '../../src/features/security/lib/index'
import { makeEntry } from './helpers'
import type { HarDoc } from '../../src/shared/types/har'

// Made-up values with the real prefix lengths: 36 characters for ghs_/ghu_, 76 for ghr_.
const GHS = 'ghs_' + 'A1b2'.repeat(9)
const GHU = 'ghu_' + 'C3d4'.repeat(9)
const GHR = 'ghr_' + 'E5f6'.repeat(19)

function responseDoc(responseBody: string, url = 'https://api.example.com/login'): HarDoc {
  return {
    log: {
      version: '1.2',
      creator: { name: 't', version: '1' },
      entries: [
        {
          startedDateTime: '2026-01-01T00:00:00.000Z',
          time: 10,
          request: {
            method: 'GET',
            url,
            httpVersion: 'h2',
            headers: [{ name: 'x-random', value: GHS }],
            queryString: [{ name: 'foo', value: GHS }],
            cookies: [],
            headersSize: 0,
            bodySize: 0,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'h2',
            headers: [],
            cookies: [],
            redirectURL: '',
            headersSize: 0,
            bodySize: 0,
            content: { size: responseBody.length, mimeType: 'application/json', text: responseBody },
          },
          cache: {},
          timings: { send: 1, wait: 5, receive: 1 },
        },
      ],
    },
  } as unknown as HarDoc
}

describe('GitHub App, user and refresh tokens (ghs_, ghu_, ghr_)', () => {
  it.each([
    ['ghs_', GHS],
    ['ghu_', GHU],
    ['ghr_', GHR],
  ])('detects a %s token under an ordinary name', (_name, token) => {
    expect(containsSecret(token)).toBe(true)
    expect(containsSecret(`Bearer ${token}`)).toBe(true)
    expect(isSensitiveParam('foo', token)).toBe(true)
    expect(isSensitiveHeader('x-random', token)).toBe(true)
  })

  it('redacts every token inside free text', () => {
    expect(redactSecretsInText(`a=${GHS} b=${GHU} c=${GHR} keep`)).toBe('a=[REDACTED] b=[REDACTED] c=[REDACTED] keep')
  })

  it('does not flag short, non-alphanumeric or other-prefix lookalikes', () => {
    const lookalikes = [
      'ghs_' + 'A1b2'.repeat(8) + 'A1b',
      'ghs_' + '-'.repeat(40),
      'ghx_' + 'A1b2'.repeat(9),
      'ghh_' + 'A1b2'.repeat(9),
      'ghs_token',
      'my_tokens_are_fine',
    ]
    for (const value of lookalikes) expect(containsSecret(value)).toBe(false)
    expect(redactSecretsInText(`value=${'ghx_' + 'A1b2'.repeat(9)}`)).toBe(`value=${'ghx_' + 'A1b2'.repeat(9)}`)
  })

  it('still detects the existing ghp_ and gho_ tokens', () => {
    expect(containsSecret('ghp_' + 'A1b2'.repeat(9))).toBe(true)
    expect(containsSecret('gho_' + 'A1b2'.repeat(9))).toBe(true)
  })

  it('flags a ghs_ token in a query parameter and a response body with no keyword hint', () => {
    const fromParam = scanHarForSecrets([makeEntry({ queryString: [{ name: 'foo', value: GHS }] })])
    expect(fromParam.totalFindings).toBe(1)
    expect(fromParam.queryTokensCount).toBe(1)

    const fromBody = scanHarForSecrets([
      makeEntry({ bodyText: JSON.stringify({ value: GHS }), encoding: '', mimeType: 'application/json' }),
    ])
    expect(fromBody.bodySecretsCount).toBe(1)
    expect(fromBody.findings.map((f) => f.location)).toContain('Response Body')
  })

  it('redacts the token in headers, query parameters and response bodies, and a rescan is clean', () => {
    const doc = responseDoc(JSON.stringify({ value: GHS }), `https://api.example.com/login?foo=${GHS}`)
    expect(scanHarForSecrets(parseHar(JSON.stringify(doc), 'a.har', 1).entries).totalFindings).toBeGreaterThan(0)

    const redacted = redactHarDoc(doc)
    const raw = JSON.stringify(redacted)
    expect(raw).not.toContain(GHS)
    expect(raw).toContain('[REDACTED]')
    expect(scanHarForSecrets(parseHar(raw, 'b.har', 1).entries).totalFindings).toBe(0)
  })
})
