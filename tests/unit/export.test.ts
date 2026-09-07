import { describe, expect, it } from 'vitest'
import { makeEntry } from './helpers'
import { buildCurl, buildFetchSnippet, buildPythonSnippet } from '../../src/features/detail/lib/snippets'

describe('export & replay snippet generators', () => {
  const entry = makeEntry({
    method: 'POST',
    url: {
      full: 'https://api.example.com/v1/users',
      protocol: 'https:',
      host: 'api.example.com',
      pathname: '/v1/users',
      search: '',
    },
    requestHeaders: [{ name: 'Authorization', value: 'Bearer token123' }],
    hasPostData: true,
    postDataText: '{"name":"Alice"}',
  })

  it('generates valid cURL commands', () => {
    const curl = buildCurl(entry)
    expect(curl).toContain('curl -X POST')
    expect(curl).toContain('https://api.example.com/v1/users')
    expect(curl).toContain('-H \'Authorization: Bearer token123\'')
    expect(curl).toContain('--data-raw \'{"name":"Alice"}\'')
  })

  it('generates valid JS fetch snippets', () => {
    const fetchCode = buildFetchSnippet(entry)
    expect(fetchCode).toContain('fetch("https://api.example.com/v1/users"')
    expect(fetchCode).toContain('"method": "POST"')
    expect(fetchCode).toContain('"Authorization": "Bearer token123"')
    expect(fetchCode).toContain('Alice')
  })

  it('generates valid Python requests snippets', () => {
    const pythonCode = buildPythonSnippet(entry)
    expect(pythonCode).toContain('import requests')
    expect(pythonCode).toContain('url = "https://api.example.com/v1/users"')
    expect(pythonCode).toContain('requests.request("POST"')
    expect(pythonCode).toContain('Alice')
  })
})
