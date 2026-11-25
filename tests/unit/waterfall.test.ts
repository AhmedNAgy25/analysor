import { describe, expect, it } from 'vitest'
import { computeTicks, fitScale, niceStep, timelineSpan, timelineWidth, zoomScale } from '../../src/features/waterfall/lib/waterfall'
import { makeEntry } from './helpers'

describe('fitScale', () => {
  it('scales span to container', () => {
    expect(fitScale(10_000, 1000)).toBe(10)
    expect(fitScale(10_000, 0)).toBeGreaterThan(0)
  })
})

describe('zoomScale', () => {
  it('widens the bars when zooming in and narrows them when zooming out', () => {
    const scale = 10
    expect(timelineWidth(10_000, zoomScale(scale, 'in'), 900)).toBeGreaterThan(timelineWidth(10_000, scale, 900))
    expect(zoomScale(scale, 'out')).toBeGreaterThan(scale)
    expect(zoomScale(zoomScale(scale, 'in'), 'out')).toBeCloseTo(scale)
    expect(zoomScale(0.01, 'in')).toBe(0.01)
  })
})

describe('niceStep', () => {
  it('picks steps at least 60px apart', () => {
    expect(niceStep(10)).toBe(1000)
    expect(niceStep(100)).toBe(10000)
    expect(niceStep(5000)).toBe(300000)
    expect(niceStep(100_000)).toBe(300000)
  })
})

describe('computeTicks', () => {
  it('covers the span from 0', () => {
    const ticks = computeTicks(5000, 10)
    expect(ticks[0]).toBe(0)
    expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(5000)
    expect(ticks.length).toBeGreaterThan(1)
  })
})

describe('timelineWidth', () => {
  it('adds room beyond the span', () => {
    expect(timelineWidth(1000, 10, 800)).toBe(1400)
    expect(timelineWidth(100_000, 10, 800)).toBe(10600)
  })
})

describe('timelineSpan', () => {
  it('computes min start and max end', () => {
    const rows = [
      makeEntry({ startedAt: 100, time: 50 }),
      makeEntry({ startedAt: 300, time: 200 }),
    ]
    expect(timelineSpan(rows)).toEqual({ startMs: 100, maxSpan: 400 })
  })

  it('handles empty input', () => {
    expect(timelineSpan([])).toEqual({ startMs: 0, maxSpan: 0 })
  })
})
