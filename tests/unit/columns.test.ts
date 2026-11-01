import { describe, expect, it } from 'vitest'
import { buildGridTemplate, columnWidth, maxWidthFor, resizeEdge, resizedWidth } from '../../src/features/requests/lib/columns'

const ALL = ['index', 'method', 'status', 'resource', 'size', 'time', 'timeline']

describe('request table columns', () => {
  it('puts handles on the right edge left of Resource and on the left edge right of it', () => {
    expect(ALL.map((id) => resizeEdge(ALL, id))).toEqual(['right', 'right', 'right', 'right', 'left', 'left', 'left'])
  })

  it('uses right-edge handles everywhere when Resource is hidden', () => {
    const cols = ALL.filter((c) => c !== 'resource')
    expect(cols.every((id) => resizeEdge(cols, id) === 'right')).toBe(true)
  })

  it('makes the border under the pointer follow it for both handle sides', () => {
    expect(resizedWidth(60, 30, 'right', 40, 200)).toBe(90)
    expect(resizedWidth(60, -30, 'left', 40, 200)).toBe(90)
    expect(resizedWidth(60, 30, 'left', 40, 200)).toBe(40)
  })

  it('keeps Resource at its minimum so the table never overflows', () => {
    // fixed columns at defaults: 36+58+48+64+62+150 = 418, Resource min 160, grid 600 px
    expect(maxWidthFor('time', ALL, {}, 600)).toBe(600 - (418 - 62) - 160)
    // with plenty of room the column's own cap applies
    expect(maxWidthFor('time', ALL, {}, 700)).toBe(160)
    expect(maxWidthFor('timeline', ALL, {}, 5000)).toBe(800)
  })

  it('clamps stale saved widths and exposes a CSS variable per fixed column', () => {
    expect(columnWidth('time', { time: 5000 })).toBe(160)
    expect(columnWidth('method', { method: 1 })).toBe(44)
    expect(buildGridTemplate(['method', 'resource'], { method: 70 })).toBe('var(--col-method, 70px) minmax(160px, 1fr)')
  })
})
