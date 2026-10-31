import { describe, expect, it } from 'vitest'
import { parseHar } from '../../src/features/ingest/lib/har'
import { redactHarDoc, scanHarForSecrets } from '../../src/features/security/lib/index'
import type { HarDoc } from '../../src/shared/types/har'

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl'
const AWS = 'AKIAIOSFODNN7EXAMPLE'

function doc(post: string | undefined, responseBody: string): HarDoc {
  return {
    log: {
      version: '1.2',
      creator: { name: 't', version: '1' },
      entries: [
        {
          startedDateTime: '2026-01-01T00:00:00.000Z',
          time: 10,
          request: {
            method: 'POST', url: 'https://api.example.com/login', httpVersion: 'h2', headers: [], queryString: [], cookies: [],
            headersSize: 0, bodySize: 0, ...(post ? { postData: { mimeType: 'application/json', text: post } } : {}),
          },
          response: {
            status: 200, statusText: 'OK', httpVersion: 'h2', headers: [], cookies: [], redirectURL: '', headersSize: 0, bodySize: 0,
            content: { size: responseBody.length, mimeType: 'application/json', text: responseBody },
          },
          cache: {},
          timings: { send: 1, wait: 5, receive: 1 },
        },
      ],
    },
  } as unknown as HarDoc
}

const scan = (d: HarDoc) => scanHarForSecrets(parseHar(JSON.stringify(d), 'a.har', 1).entries)

describe('secrets in request and response bodies', () => {
  it('redacts a recognisable key stored under an innocent field name', () => {
    const out = JSON.stringify(redactHarDoc(doc(JSON.stringify({ aws: AWS, note: 'keep me' }), '{}')))
    expect(out).not.toContain(AWS)
    expect(out).toContain('keep me')
  })

  it('scans and redacts tokens returned in a response body', () => {
    const body = JSON.stringify({ access_token: JWT, refresh_token: 'r-123', user: { author: 'Bob', keywords: 'shoes' } })
    const d = doc(undefined, body)
    expect(scan(d).findings.map((f) => f.location)).toContain('Response Body')

    const out = JSON.stringify(redactHarDoc(d))
    expect(out).not.toContain(JWT)
    expect(out).not.toContain('r-123')
    expect(out).toContain('Bob')
    expect(out).toContain('shoes')
  })

  it('does not flag ordinary response fields that only contain words like author or key', () => {
    const d = doc(undefined, JSON.stringify({ author: 'Bob', keywords: 'shoes', primaryKey: 'abc', monkey: 'x' }))
    expect(scan(d).totalFindings).toBe(0)
  })

  it('redacts a JWT embedded in non-JSON response text', () => {
    const d = doc(undefined, `<script>window.token = "${JWT}"</script>`)
    expect(scan(d).totalFindings).toBe(1)
    expect(JSON.stringify(redactHarDoc(d))).not.toContain(JWT)
  })
})
