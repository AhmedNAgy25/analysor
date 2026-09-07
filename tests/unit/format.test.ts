import { describe, expect, it } from 'vitest'
import {
  escapeHtml,
  formatBytes,
  formatClock,
  formatMs,
  formatRelative,
} from '../../src/shared/lib/format'

describe('formatBytes', () => {
  it('formats byte units', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1023)).toBe('1023 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB')
    expect(formatBytes(1024 ** 3)).toBe('1.0 GB')
  })

  it('handles invalid input', () => {
    expect(formatBytes(-1)).toBe('-')
    expect(formatBytes(Number.NaN)).toBe('-')
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('-')
  })
})

describe('formatMs', () => {
  it('formats sub-second values', () => {
    expect(formatMs(0)).toBe('0 ms')
    expect(formatMs(0.5)).toBe('0.50 ms')
    expect(formatMs(999)).toBe('999 ms')
  })

  it('formats seconds', () => {
    expect(formatMs(1000)).toBe('1.00 s')
    expect(formatMs(1500)).toBe('1.50 s')
  })

  it('handles invalid input', () => {
    expect(formatMs(-5)).toBe('-')
    expect(formatMs(Number.NaN)).toBe('-')
  })
})

describe('formatClock', () => {
  it('renders a full date', () => {
    const ts = new Date(2024, 0, 2, 3, 4, 5, 678).getTime()
    expect(formatClock(ts)).toMatch(/2024/)
  })

  it('handles zero', () => {
    expect(formatClock(0)).toBe('-')
  })
})

describe('formatRelative', () => {
  it('formats durations', () => {
    expect(formatRelative(500)).toBe('500 ms')
    expect(formatRelative(1500)).toBe('1.5 s')
    expect(formatRelative(65_000)).toBe('1m 5s')
    expect(formatRelative(3_600_000)).toBe('1h 0m')
  })

  it('handles invalid input', () => {
    expect(formatRelative(Number.NaN)).toBe('-')
  })
})

describe('escapeHtml', () => {
  it('escapes markup-significant characters', () => {
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;')
  })

  it('leaves safe text untouched', () => {
    expect(escapeHtml('api.example.com/health')).toBe('api.example.com/health')
  })

  it('neutralizes a script-injection payload', () => {
    expect(escapeHtml('</title><script>alert(1)</script>')).not.toContain('<script>')
    expect(escapeHtml('</title><script>alert(1)</script>')).toContain('&lt;script&gt;')
  })
})
