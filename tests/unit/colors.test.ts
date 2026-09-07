import { describe, expect, it } from 'vitest'
import { statusColor, typeColor } from '../../src/shared/lib/colors'

describe('statusColor', () => {
  it('maps status classes', () => {
    expect(statusColor(200)).toBe('text-ok')
    expect(statusColor(301)).toBe('text-cyan')
    expect(statusColor(404)).toBe('text-warn')
    expect(statusColor(500)).toBe('text-err')
    expect(statusColor(0)).toBe('text-err')
    expect(statusColor(99)).toBe('text-text-dim')
  })
})

describe('typeColor', () => {
  it('maps resource types', () => {
    expect(typeColor('document')).toBe('text-purple')
    expect(typeColor('stylesheet')).toBe('text-cyan')
    expect(typeColor('image')).toBe('text-ok')
    expect(typeColor('font')).toBe('text-warn')
    expect(typeColor('json')).toBe('text-accent')
    expect(typeColor('script')).toBe('text-accent')
    expect(typeColor('other')).toBe('text-text-dim')
  })
})
