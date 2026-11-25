import { describe, expect, it } from 'vitest'
import { displayHost, splitUrl } from '../../src/shared/lib/url'

describe('displayHost', () => {
  it('shows a port only when the URL has one', () => {
    expect(displayHost(splitUrl('http://localhost:5000/api'))).toBe('localhost:5000')
    expect(displayHost(splitUrl('https://example.com/'))).toBe('example.com')
    expect(displayHost(splitUrl('http://[::1]:3000/'))).toBe('[::1]:3000')
  })
})

describe('splitUrl', () => {
  it('splits a full URL', () => {
    expect(splitUrl('https://api.example.com:8443/path?q=1#hash')).toEqual({
      protocol: 'https',
      host: 'api.example.com',
      port: '8443',
      pathname: '/path',
      search: '?q=1',
      full: 'https://api.example.com:8443/path?q=1#hash',
    })
  })

  it('drops the fragment before parsing search', () => {
    expect(splitUrl('https://example.com/a?b=1#c')).toEqual(
      expect.objectContaining({ pathname: '/a', search: '?b=1' }),
    )
  })

  it('parses relative URLs and keeps protocol-relative as a path', () => {
    expect(splitUrl('//example.com/x')).toEqual(
      expect.objectContaining({ host: '', pathname: '//example.com/x' }),
    )
    expect(splitUrl('/just/a/path')).toEqual(
      expect.objectContaining({ pathname: '/just/a/path', host: '' }),
    )
  })

  it('falls back to full string when unparseable', () => {
    expect(splitUrl('not a url')).toEqual(
      expect.objectContaining({ pathname: 'not a url', full: 'not a url' }),
    )
  })
})
