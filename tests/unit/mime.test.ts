import { describe, expect, it } from 'vitest'
import { guessResourceType, mimeBase } from '../../src/shared/lib/mime'

describe('mimeBase', () => {
  it('strips parameters and lowercases', () => {
    expect(mimeBase('text/HTML; charset=utf-8')).toBe('text/html')
    expect(mimeBase('')).toBe('unknown')
  })
})

describe('guessResourceType', () => {
  const cases: [string, string][] = [
    ['application/javascript', 'script'],
    ['text/html', 'document'],
    ['text/css', 'stylesheet'],
    ['image/png', 'image'],
    ['font/woff2', 'font'],
    ['application/json', 'json'],
    ['application/wasm', 'wasm'],
    ['text/plain', 'text'],
    ['application/octet-stream', 'other'],
  ]
  it.each(cases)('maps %s -> %s', (mime, expected) => {
    expect(guessResourceType(mime)).toBe(expected)
  })
})
