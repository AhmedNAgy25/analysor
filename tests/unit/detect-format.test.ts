import { describe, it, expect } from 'vitest'
import { detectFormat, detectFormatFromText } from '../../src/features/ingest/lib/detect-format'

describe('detectFormat', () => {
  it('detects standard HAR 1.2 document', () => {
    const harObj = {
      log: {
        version: '1.2',
        entries: [],
      },
    }
    expect(detectFormat(harObj)).toBe('har')
  })

  it('detects Analysor Extension JSON', () => {
    const extObj = {
      analysor: {
        format: 'extension-capture',
        version: '1.0.0',
      },
      entries: [],
    }
    expect(detectFormat(extObj)).toBe('extension-json')
  })

  it('returns unknown for general objects or null', () => {
    expect(detectFormat(null)).toBe('unknown')
    expect(detectFormat({})).toBe('unknown')
    expect(detectFormat({ foo: 'bar' })).toBe('unknown')
    expect(detectFormat('string')).toBe('unknown')
  })
})

describe('detectFormatFromText', () => {
  it('detects Extension JSON via prefix scan', () => {
    const text = JSON.stringify({
      analysor: {
        version: '1.0.0',
        format: 'extension-capture',
      },
      entries: [],
    })
    expect(detectFormatFromText(text)).toBe('extension-json')
  })

  it('detects HAR via prefix scan', () => {
    const text = JSON.stringify({
      log: {
        version: '1.2',
        entries: [{ startedDateTime: '2026-09-29T00:00:00Z', request: { url: 'https://example.com' } }],
      },
    })
    expect(detectFormatFromText(text)).toBe('har')
  })

  it('returns unknown for non-JSON or invalid text', () => {
    expect(detectFormatFromText('')).toBe('unknown')
    expect(detectFormatFromText('not json')).toBe('unknown')
    expect(detectFormatFromText('{"random":"data"}')).toBe('unknown')
  })
})
