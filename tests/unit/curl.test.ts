import { describe, expect, it } from 'vitest'
import { buildCurl } from '../../src/features/detail/lib/snippets'
import { makeEntry } from './helpers'

describe('buildCurl', () => {
  it('builds a GET command', () => {
    expect(buildCurl(makeEntry({ method: 'GET' }))).toBe('curl -X GET \'https://example.com/\'')
  })

  it('appends headers', () => {
    const e = makeEntry({
      requestHeaders: [
        { name: 'Accept', value: 'application/json' },
        { name: 'X-Key', value: "a'b" },
      ],
    })
    const curl = buildCurl(e)
    expect(curl).toContain("  -H 'Accept: application/json'")
    expect(curl).toContain("  -H 'X-Key: a'\\''b'")
  })

  it('appends post data', () => {
    const e = makeEntry({ hasPostData: true, postDataText: 'hello=world' })
    expect(buildCurl(e)).toContain("  --data-raw 'hello=world'")
  })
})
