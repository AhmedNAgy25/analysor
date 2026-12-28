import { type KeyboardEvent, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual'
import { Zap } from 'lucide-react'
import type { NormalizedEntry } from '../../../shared/types/har'
import { useActiveHar, selectEntry, setHoveredEntry, useStore } from '../../../store'
import { cx } from '../../../shared/lib/cx'
import { Empty } from '../../../shared/ui/ui'
import { formatRelative } from '../../../shared/lib/format'
import { WaterfallRow } from './WaterfallRow'
import { computeTicks, fitScale, timelineSpan, timelineWidth, zoomScale } from '../lib/waterfall'
import {
  detectPrimaryOrigin,
  filterNoise,
  countNoiseByType,
} from '../../../shared/lib/noise-filter.js'

export function WaterfallView() {
  const active = useActiveHar()
  const hoveredEntry = useStore((s) => s.hoveredEntry)
  const filterDevNoise = useStore((s) => s.filterDevNoise)
  const toggleDevNoise = useStore((s) => s.toggleDevNoise)
  const [msPerPx, setMsPerPx] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const [containerW, setContainerW] = useState(900)

  const primaryOrigin = useMemo(
    () => (active ? detectPrimaryOrigin(active.har.entries) : null),
    [active],
  )

  const noiseCounts = useMemo(
    () => (active ? countNoiseByType(active.har.entries, primaryOrigin) : null),
    [active, primaryOrigin],
  )

  const noiseTotal = noiseCounts
    ? noiseCounts.dev_tooling + noiseCounts.browser_noise + noiseCounts.unrelated_loopback
    : 0

  const rows = useMemo(() => {
    if (!active) return []
    const raw = active.har.entries
    const entries = filterDevNoise ? filterNoise(raw, {}, primaryOrigin) : raw
    return [...entries].sort((a, b) => a.startedAt - b.startedAt)
  }, [active, filterDevNoise, primaryOrigin])

  const { startMs, maxSpan } = useMemo(() => timelineSpan(rows), [rows])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => setContainerW(Math.max(el.clientWidth, 400) - 250 - 8)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const [cursor, setCursor] = useState(0)
  const tabStop = Math.min(cursor, rows.length - 1)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const movingFocus = useRef(false)

  // Keep the tab stop mounted even when a wheel scroll takes it outside the virtual window.
  const rangeExtractor = useCallback((range: Range) => {
    const indexes = defaultRangeExtractor(range)
    if (tabStop < 0 || indexes.includes(tabStop)) return indexes
    return tabStop < indexes[0] ? [tabStop, ...indexes] : [...indexes, tabStop]
  }, [tabStop])

  const virtualizer = useVirtualizer({
    rangeExtractor,
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 23,
    overscan: 12,
  })

  useLayoutEffect(() => {
    if (!movingFocus.current) return
    movingFocus.current = false
    buttonRef.current?.focus({ preventScroll: true })
  }, [tabStop])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !rows.length) return
    let next: number
    const { key } = event
    if (key === 'ArrowDown' || key === 'j') next = Math.min(tabStop + 1, rows.length - 1)
    else if (key === 'ArrowUp' || key === 'k') next = Math.max(tabStop - 1, 0)
    else if (key === 'Home') next = 0
    else if (key === 'End') next = rows.length - 1
    else return

    event.preventDefault()
    virtualizer.scrollToIndex(next, { align: 'auto' })
    if (next !== tabStop) {
      movingFocus.current = true
      setCursor(next)
    }
  }

  if (!active) return <Empty message="Load a HAR file to see the waterfall" />

  const scale = msPerPx ?? fitScale(maxSpan, containerW)
  const totalPx = timelineWidth(maxSpan, scale, containerW)
  const ticks = computeTicks(maxSpan, scale)

  const zoom = (direction: 'in' | 'out') => setMsPerPx((v) => zoomScale(v ?? scale, direction))

  const jumpToEntry = (e: NormalizedEntry) => {
    setSelected(e.index)
    selectEntry(e.index)
  }

  return (
    <div role="tabpanel" id="tabpanel-waterfall" aria-labelledby="tab-waterfall" className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border bg-surface px-2 py-1">
        <span className="font-mono text-[10.5px] text-text-faint">
          {rows.length} requests · span {formatRelative(maxSpan)}
        </span>

        {noiseTotal > 0 && (
          <button
            type="button"
            onClick={toggleDevNoise}
            className={cx(
              'ml-1.5 flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10.5px] font-medium border cursor-pointer transition-colors',
              filterDevNoise
                ? 'border-accent/30 bg-accent/10 text-accent hover:bg-accent/20'
                : 'border-warn/30 bg-warn/10 text-warn hover:bg-warn/20',
            )}
            title={
              filterDevNoise
                ? `Showing clean timeline. ${noiseTotal} dev/outlier request(s) filtered. Click to show all.`
                : `Showing all requests. Click to filter ${noiseTotal} dev noise item(s).`
            }
          >
            <Zap className="h-3 w-3" />
            {filterDevNoise ? `${noiseTotal} noise filtered` : 'Showing all noise'}
          </button>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => zoom('in')}
            className="btn-sm"
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoom('out')}
            className="btn-sm"
            title="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setMsPerPx(null)}
            className="btn-sm"
            title="Fit entire capture"
          >
            Fit
          </button>
        </div>
      </div>

      <div
        ref={headerRef}
        className="overflow-hidden shrink-0 border-b border-border bg-surface-2 font-mono text-[9.5px] font-semibold uppercase tracking-wide text-text-faint"
      >
        <div className="grid grid-cols-[250px_1fr]" style={{ minWidth: totalPx + 250 }}>
          <span className="sticky left-0 border-r border-border bg-surface-2 px-2 py-0.5" style={{ zIndex: 1 }}>
            Request
          </span>
          <span className="relative min-w-[400px] px-2 py-0.5">
            <span className="absolute left-2 top-0 h-full" style={{ left: 0 }}>
              <div className="relative" style={{ width: totalPx }}>
                {ticks.map((t) => (
                  <span key={t} className="absolute top-0" style={{ left: t / scale }}>
                    {formatRelative(t)}
                    <span className="absolute left-0 top-[14px] h-screen w-px bg-border/40 pointer-events-none" />
                  </span>
                ))}
              </div>
            </span>
          </span>
        </div>
      </div>

      <div
        ref={scrollRef}
        role="toolbar"
        aria-label="Waterfall requests"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-auto"
        onScroll={(e) => {
          if (headerRef.current) {
            headerRef.current.scrollLeft = e.currentTarget.scrollLeft
          }
        }}
      >
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize(), minWidth: totalPx + 250 }}>
          {virtualizer.getVirtualItems().map((vi) => {
            const e = rows[vi.index]
            return (
              <div
                key={vi.key}
                data-index={vi.index}
                ref={virtualizer.measureElement}
                className="absolute left-0 top-0 w-full"
                style={{ transform: `translateY(${vi.start}px)` }}
              >
                <WaterfallRow
                  ref={tabStop === vi.index ? buttonRef : undefined}
                  tabIndex={tabStop === vi.index ? 0 : -1}
                  onFocus={() => setCursor(vi.index)}
                  e={e}
                  startMs={startMs}
                  msPerPx={scale}
                  selected={selected === e.index}
                  hovered={hoveredEntry === e.index}
                  onSelect={() => jumpToEntry(e)}
                  onHover={setHoveredEntry}
                />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
