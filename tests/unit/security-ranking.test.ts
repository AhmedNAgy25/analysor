import { describe, expect, it } from 'vitest'
import { meetsSeverityThreshold, scanHarForSecrets } from '../../src/features/security/lib/index'
import { makeEntry } from './helpers'

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJl'
const cookie = (name: string, value: string) => ({ name, value })
const login = makeEntry({
  method: 'POST',
  hasPostData: true,
  postDataText: JSON.stringify({ username: 'a', password: 'hunter2' }),
})

describe('security finding ranking', () => {
  it.each([
    ['high', ['high']],
    ['medium', ['high', 'medium']],
    ['low', ['high', 'medium', 'low']],
  ] as const)('includes findings at or above %s', (threshold, expected) => {
    const levels = ['high', 'medium', 'low'] as const
    expect(levels.filter((level) => meetsSeverityThreshold(level, threshold))).toEqual(expected)
  })

  it('ignores preference cookies but not a secret hiding under such a name', () => {
    const scan = (name: string, value: string) =>
      scanHarForSecrets([makeEntry({ requestCookies: [cookie(name, value)] })]).totalFindings
    expect(scan('NEXT_LOCALE', 'ar')).toBe(0)
    expect(scan('theme', 'dark')).toBe(0)
    expect(scan('timezone', 'Africa/Cairo')).toBe(0)
    expect(scan('logged_out', '')).toBe(0)
    expect(scan('theme', JWT)).toBe(1)
    expect(scan('theme_id', 'dark')).toBe(1)
  })

  it('reports a token sent on many requests once, with a count', () => {
    const entry = makeEntry({ requestHeaders: [{ name: 'Authorization', value: 'Bearer abc' }] })
    const scan = scanHarForSecrets([entry, entry, entry])
    expect(scan.totalFindings).toBe(1)
    expect(scan.authHeadersCount).toBe(1)
    expect(scan.findings[0].occurrences).toBe(3)
  })

  it('keeps different values of the same header apart', () => {
    const withToken = (value: string) => makeEntry({ requestHeaders: [{ name: 'Authorization', value }] })
    expect(scanHarForSecrets([withToken('Bearer a'), withToken('Bearer b')]).authHeadersCount).toBe(2)
  })

  it('lists the login password before cookies, however many come first', () => {
    const tracked = Array.from({ length: 30 }, (_, i) => makeEntry({ requestCookies: [cookie('_ga', `GA1.${i}`)] }))
    const scan = scanHarForSecrets([...tracked, login])
    expect(scan.findings[0].location).toBe('Payload')
    expect(scan.findings[0].severity).toBe('high')
    expect(scan.findings.at(-1)?.severity).toBe('low')
    expect(scan.highSeverityCount).toBe(1)
  })

  it('counts a cookie once when the HAR holds it as a header and as a parsed list', () => {
    const requestHeaders = [{ name: 'Cookie', value: `jwt=${JWT}; theme=dark` }]
    const both = scanHarForSecrets([makeEntry({ requestHeaders, requestCookies: [cookie('jwt', JWT)] })])
    const headerOnly = scanHarForSecrets([makeEntry({ requestHeaders })])
    for (const scan of [both, headerOnly]) {
      expect(scan.totalFindings).toBe(1)
      expect(scan.findings[0]).toMatchObject({ location: 'Cookie', name: 'jwt', severity: 'high' })
    }
  })

  it('reads several Set-Cookie values joined into one header', () => {
    const value = `sid=abc; HttpOnly\nNEXT_LOCALE=ar; Path=/`
    const scan = scanHarForSecrets([makeEntry({ responseHeaders: [{ name: 'Set-Cookie', value }] })])
    expect(scan.findings.map((f) => f.name)).toEqual(['sid'])
  })

  it('never includes a cookie value in the result', () => {
    const scan = scanHarForSecrets([makeEntry({ requestCookies: [cookie('session', 's3cr3t-value')] })])
    expect(JSON.stringify(scan)).not.toContain('s3cr3t-value')
  })
})
