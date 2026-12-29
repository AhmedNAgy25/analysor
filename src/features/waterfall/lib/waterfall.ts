import type { NormalizedEntry } from '../../../shared/types/har'

export interface TimelineSpan {
  startMs: number
  maxSpan: number
}

export function timelineSpan(rows: NormalizedEntry[]): TimelineSpan {
  if (!rows.length) return { startMs: 0, maxSpan: 0 }
  let min = Infinity
  let max = -Infinity
  for (const r of rows) {
    if (r.startedAt < min) min = r.startedAt
    if (r.startedAt + r.time > max) max = r.startedAt + r.time
  }
  return { startMs: min, maxSpan: Math.max(max - min, 1) }
}

export const WATERFALL_SORTS = [
  { value: 'start', label: 'Start', title: 'Sort by start time' },
  { value: 'total', label: 'Total', title: 'Sort by total time, longest first' },
  { value: 'wait', label: 'Wait', title: 'Sort by wait (TTFB), longest first' },
] as const

export type WaterfallSort = (typeof WATERFALL_SORTS)[number]['value']

/** Start order, or the longest total time or wait first. Equal rows stay in start order. */
export function sortRows(entries: NormalizedEntry[], sort: WaterfallSort): NormalizedEntry[] {
  const length = (e: NormalizedEntry) => (sort === 'total' ? e.time : sort === 'wait' ? e.timings.wait : 0)
  return [...entries].sort((a, b) => length(b) - length(a) || a.startedAt - b.startedAt)
}

export function fitScale(maxSpan: number, containerWidth: number): number {
  return Math.max(maxSpan / Math.max(containerWidth, 100), 0.05)
}

const ZOOM_STEP = 1.6

/** The scale is ms per pixel, so zooming in makes it smaller. */
export function zoomScale(scale: number, direction: 'in' | 'out'): number {
  return Math.max(direction === 'in' ? scale / ZOOM_STEP : scale * ZOOM_STEP, 0.01)
}

const NICE_STEPS = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 30000, 60000, 120000, 300000]

export function niceStep(scale: number): number {
  return NICE_STEPS.find((s) => s / scale >= 60) ?? NICE_STEPS[NICE_STEPS.length - 1]
}

export function computeTicks(maxSpan: number, scale: number): number[] {
  const step = niceStep(scale)
  const ticks: number[] = []
  for (let t = 0; t <= maxSpan; t += step) ticks.push(t)
  return ticks
}

export function timelineWidth(maxSpan: number, scale: number, containerWidth: number): number {
  return Math.max(maxSpan / scale + 600, containerWidth + 600)
}
