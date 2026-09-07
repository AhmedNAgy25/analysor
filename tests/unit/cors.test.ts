import { describe, expect, it } from 'vitest'
import { getLoopbackOrigin, isPreflightAllowed, setCors } from '../../src/adapters/cli/cors'

const reqWithOrigin = (origin?: string) => ({ headers: origin === undefined ? {} : { origin } })

const captureHeaders = () => {
  const headers = new Map<string, string | string[]>()
  return {
    headers,
    res: { setHeader: (name: string, value: string | string[]) => void headers.set(name, value) },
  }
}

describe('CORS loopback policy', () => {
  it('recognizes loopback origins', () => {
    expect(getLoopbackOrigin(reqWithOrigin('http://127.0.0.1:5176'))).toBe('http://127.0.0.1:5176')
    expect(getLoopbackOrigin(reqWithOrigin('http://localhost:3000'))).toBe('http://localhost:3000')
    expect(getLoopbackOrigin(reqWithOrigin('https://127.0.0.1'))).toBe('https://127.0.0.1')
    expect(getLoopbackOrigin(reqWithOrigin('http://localhost'))).toBe('http://localhost')
    expect(getLoopbackOrigin(reqWithOrigin('http://[::1]:5176'))).toBe('http://[::1]:5176')
  })

  it('rejects non-loopback and lookalike origins', () => {
    expect(getLoopbackOrigin(reqWithOrigin('https://evil.com'))).toBeNull()
    expect(getLoopbackOrigin(reqWithOrigin('http://127.0.0.1.evil.com'))).toBeNull()
    expect(getLoopbackOrigin(reqWithOrigin('http://localhost.evil.com'))).toBeNull()
    expect(getLoopbackOrigin(reqWithOrigin('http://127.0.0.1:5176.evil.com'))).toBeNull()
    expect(getLoopbackOrigin(reqWithOrigin('http://[::1].evil.com'))).toBeNull()
    expect(getLoopbackOrigin(reqWithOrigin(undefined))).toBeNull()
  })

  it('reflects loopback origins and emits no wildcard', () => {
    const { headers, res } = captureHeaders()
    setCors(reqWithOrigin('http://127.0.0.1:5176'), res)
    expect(headers.get('Access-Control-Allow-Origin')).toBe('http://127.0.0.1:5176')
    expect(headers.get('Vary')).toBe('Origin')
  })

  it('emits no CORS headers for untrusted or missing origins', () => {
    for (const origin of ['https://evil.com', undefined]) {
      const { headers, res } = captureHeaders()
      setCors(reqWithOrigin(origin), res)
      expect(headers.has('Access-Control-Allow-Origin')).toBe(false)
    }
  })

  it('allows preflights without origin or from loopback, blocks the rest', () => {
    expect(isPreflightAllowed(reqWithOrigin(undefined))).toBe(true)
    expect(isPreflightAllowed(reqWithOrigin('http://localhost:5176'))).toBe(true)
    expect(isPreflightAllowed(reqWithOrigin('https://evil.com'))).toBe(false)
  })
})
