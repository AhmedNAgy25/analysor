import { describe, expect, it } from 'vitest'
import { parseHar } from '../../src/features/ingest/lib/har'
import { redactHarDoc, scanHarForSecrets } from '../../src/features/security/lib/index'
import { isSensitiveHeader, isSensitiveParam } from '../../src/features/security/lib/patterns'
import type { HarDoc } from '../../src/shared/types/har'

const mockHarJson: HarDoc = {
  log: {
    version: '1.2',
    creator: { name: 'test', version: '1.0' },
    entries: [
      {
        startedDateTime: '2024-01-01T00:00:00.000Z',
        time: 100,
        request: {
          method: 'POST',
          url: 'https://api.example.com/login?access_token=secret123',
          httpVersion: 'HTTP/2',
          headers: [
            { name: 'Authorization', value: 'Bearer secret_token_abc' },
            { name: 'X-Api-Key', value: 'my_secret_key' },
            { name: 'X-Custom-Auth', value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.t-415oXOUOuMRdPDR07KoESt7DwA8ldfDrE17T_i6gU' },
          ],
          queryString: [{ name: 'access_token', value: 'secret123' }],
          cookies: [{ name: 'session_id', value: 'xyz789' }],
          headersSize: 100,
          bodySize: 50,
          postData: {
            mimeType: 'application/json',
            text: JSON.stringify({ username: 'john', password: 'supersecretpassword' }),
          },
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/2',
          headers: [{ name: 'Set-Cookie', value: 'session_id=xyz789' }],
          cookies: [{ name: 'session_id', value: 'xyz789' }],
          content: { size: 100, mimeType: 'application/json', text: '{"status":"ok"}' },
          redirectURL: '',
          headersSize: 100,
          bodySize: 100,
        },
        cache: {},
        timings: { wait: 50 },
      },
      {
        startedDateTime: '2024-01-01T00:00:01.000Z',
        time: 50,
        request: {
          method: 'POST',
          url: 'https://oauth.example.com/token',
          httpVersion: 'HTTP/2',
          headers: [{ name: 'content-type', value: 'application/x-www-form-urlencoded' }],
          queryString: [],
          cookies: [],
          headersSize: 50,
          bodySize: 60,
          postData: {
            mimeType: 'application/x-www-form-urlencoded',
            text: 'grant_type=client_credentials&client_id=my_client&client_secret=topsecret_password',
          },
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/2',
          headers: [],
          cookies: [],
          content: { size: 20, mimeType: 'application/json', text: '{}' },
          redirectURL: '',
          headersSize: 20,
          bodySize: 20,
        },
        cache: {},
        timings: { wait: 20 },
      },
    ],
  },
}

describe('security scanner and redaction', () => {
  it('detects sensitive headers, JWT tokens, cookies, query params, and body payload secrets', () => {
    const parsed = parseHar(JSON.stringify(mockHarJson), 'test.har', 1000)
    const scan = scanHarForSecrets(parsed.entries)

    expect(scan.totalFindings).toBeGreaterThan(0)
    expect(scan.authHeadersCount).toBeGreaterThanOrEqual(3)
    expect(scan.queryTokensCount).toBe(1)
    expect(scan.cookiesCount).toBe(2)
    expect(scan.bodySecretsCount).toBe(2)
  })

  it('redacts raw HAR document sensitive fields cleanly and updates URL strings', () => {
    const redacted = redactHarDoc(mockHarJson)
    const req = redacted.log.entries[0].request
    const res = redacted.log.entries[0].response
    const formReq = redacted.log.entries[1].request

    expect(req.headers.find((h) => h.name === 'Authorization')?.value).toBe('Bearer [REDACTED]')
    expect(req.headers.find((h) => h.name === 'X-Api-Key')?.value).toBe('[REDACTED]')
    expect(req.headers.find((h) => h.name === 'X-Custom-Auth')?.value).toBe('[REDACTED]')
    expect(req.queryString.find((q) => q.name === 'access_token')?.value).toBe('[REDACTED]')
    expect(req.cookies[0].value).toBe('[REDACTED]')
    expect(res.cookies[0].value).toBe('[REDACTED]')

    // Verify raw URL string updated
    expect(req.url).toContain('%5BREDACTED%5D')
    expect(req.url).not.toContain('secret123')

    // Verify JSON body redacted
    const postObj = JSON.parse(req.postData?.text || '{}') as Record<string, unknown>
    expect(postObj.password).toBe('[REDACTED]')
    expect(postObj.username).toBe('john')

    // Verify form-urlencoded body redacted
    expect(formReq.postData?.text).toContain('client_secret=%5BREDACTED%5D')
    expect(formReq.postData?.text).not.toContain('topsecret_password')
  })

  it('produces 0 findings when re-scanning an in-place redacted HAR', () => {
    const redacted = redactHarDoc(mockHarJson)
    const sanitizedParsed = parseHar(JSON.stringify(redacted), 'test.sanitized.har', 1000)
    const scan = scanHarForSecrets(sanitizedParsed.entries)

    expect(scan.authHeadersCount).toBe(0)
    expect(scan.queryTokensCount).toBe(0)
    expect(scan.bodySecretsCount).toBe(0)
    expect(scan.totalFindings).toBe(0)
  })

  it('matches sensitive parameter and header names by word, not substring', () => {
    for (const safe of ['author', 'keyword', 'keywords', 'authority', 'monkey']) {
      expect(isSensitiveParam(safe, 'shoes')).toBe(false)
      expect(isSensitiveHeader(safe, 'value')).toBe(false)
    }
    expect(isSensitiveHeader(':authority', 'example.com')).toBe(false)
    expect(isSensitiveHeader('access-control-allow-credentials', 'true')).toBe(false)

    for (const param of ['api_key', 'apiKey', 'APIKey', 'x-auth-token', 'dbPassword', 'user_secret', 'clientAuth', 'oauth2_token']) {
      expect(isSensitiveParam(param, 'val')).toBe(true)
    }
    for (const header of ['x-auth-token', 'X-Custom-Auth', 'X-Session-Token', 'X-Client-Secret', 'X-User-Credential', 'X-User-Credentials', 'X-AuthToken']) {
      expect(isSensitiveHeader(header, 'val')).toBe(true)
    }
  })

  it('keeps innocent query params like keyword and author during scan and redaction', () => {
    const har: HarDoc = {
      log: {
        version: '1.2',
        creator: { name: 'test', version: '1.0' },
        entries: [
          {
            startedDateTime: '2024-01-01T00:00:00.000Z',
            time: 100,
            request: {
              method: 'GET',
              url: 'https://example.com/search?keyword=shoes&author=Sam&apiKey=secret123',
              httpVersion: 'HTTP/2',
              headers: [{ name: 'author', value: 'Sam' }],
              queryString: [
                { name: 'keyword', value: 'shoes' },
                { name: 'author', value: 'Sam' },
                { name: 'apiKey', value: 'secret123' },
              ],
              cookies: [],
              headersSize: 0,
              bodySize: 0,
            },
            response: {
              status: 200,
              statusText: 'OK',
              httpVersion: 'HTTP/2',
              headers: [],
              cookies: [],
              content: { size: 0, mimeType: 'application/json', text: '{}' },
              redirectURL: '',
              headersSize: 0,
              bodySize: 0,
            },
            cache: {},
            timings: { wait: 10 },
          },
        ],
      },
    }
    const scan = scanHarForSecrets(parseHar(JSON.stringify(har), 'search.har', 500).entries)
    expect(scan.queryTokensCount).toBe(1)
    expect(scan.authHeadersCount).toBe(0)

    const redacted = redactHarDoc(har)
    const req = redacted.log.entries[0].request
    expect(req.queryString.find((q) => q.name === 'keyword')?.value).toBe('shoes')
    expect(req.queryString.find((q) => q.name === 'author')?.value).toBe('Sam')
    expect(req.queryString.find((q) => q.name === 'apiKey')?.value).toBe('[REDACTED]')
    expect(req.url).toContain('keyword=shoes')
    expect(req.url).toContain('author=Sam')
    expect(req.url).not.toContain('secret123')
  })
})
