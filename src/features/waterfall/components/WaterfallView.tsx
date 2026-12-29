import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Zap } from 'lucide-react'
import type { NormalizedEntry } from '../../../shared/types/har'
import { useActiveHar, selectEntry, setHoveredEntry, useStore } from '../../../store'
import { cx } from '../../../shared/lib/cx'
import { Empty, MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { formatMs, formatRelative } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url'
import { TIMING_SEGMENTS } from '../lib/timings'
import {
  WATERFALL_SORTS,
  computeTicks,
  fitScale,
  sortRows,
  timelineSpan,
  timelineWidth,
  zoomScale,
  type WaterfallSort,
} from '../lib/waterfall'
import { TimingLegend } from './TimingLegend'
import {
  detectPrimaryOrigin,
  filterNoise,
  countNoiseByType,
} from '../../../shared/lib/noise-filter.js'

function WaterfallRow({
  e,
  startMs,
  msPerPx,
  selected,
  hovered,
  onSelect,
  onHover,
}: {
  e: NormalizedEntry
  startMs: number
  msPerPx: number
  selected: boolean
  hovered: boolean
  onSelect: () => void
  onHover: (index: number | null) => void
}) {
  const offset = Math.max((e.startedAt - startMs) / msPerPx, 0)
  const segments: { key: string; ms: number; left: number; color: string }[] = []
  {
    let cursor = offset
    for (const s of TIMING_SEGMENTS) {
      const ms = e.timings[s.key]
      if (ms <= 0) continue
      segments.push({ key: s.key, ms, left: cursor, color: s.color })
      cursor += ms / msPerPx
    }
  }
  return (
    <div
      className={cx(
        'grid grid-cols-[250px_1fr] border-b border-border/40 hover:bg-surface-2 cursor-pointer',
        selected && 'bg-accent-dim/10',
        hovered && !selected && 'bg-accent-dim/20',
        e.status >= 400 || e.error ? 'bg-err/[0.05]' : 'bg-surface',
      )}
      onClick={onSelect}
      onMouseEnter={() => onHover(e.index)}
      onMouseLeave={() => onHover(null)}
    >
      <div className="sticky left-0 z-10 flex min-w-0 items-center gap-1 border-r border-border bg-surface px-1.5" style={{ zIndex: 1 }}>
        <MethodBadge method={e.method} />
        <StatusBadge status={e.status} />
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-text-dim" dir="ltr" title={e.url.full}>
          <span className="text-text-faint">{displayHost(e.url)}</span>
          {e.url.pathname}
        </span>
        <span className="shrink-0 font-mono text-[9.5px] text-text-faint">{formatMs(e.time)}</span>
      </div>
      <div className="relative h-[22px] min-w-[400px]">
        {segments.map((s) => (
          <div
            key={s.key}
            className="absolute top-1 h-[14px] rounded-[2px]"
            style={{
              left: s.left,
              width: Math.max(s.ms / msPerPx, 1.5),
              background: s.color,
              opacity: 0.85,
            }}
            title={`${s.key}: ${formatMs(s.ms)}`}
          />
        ))}
      </div>
    </div>
  )
}

export function WaterfallView() {
  const active = useActiveHar()
  const hoveredEntry = useStore((s) => s.hoveredEntry)
  const filterDevNoise = useStore((s) => s.filterDevNoise)
  const toggleDevNoise = useStore((s) => s.toggleDevNoise)
  const [msPerPx, setMsPerPx] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [sort, setSort] = useState<WaterfallSort>('start')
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
    return sortRows(entries, sort)
  }, [active, filterDevNoise, primaryOrigin, sort])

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

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 23,
    overscan: 12,
  })

  if (!active) return <Empty message="Load a HAR file to see the waterfall" />

  const scale = msPerPx ?? fitScale(maxSpan, containerW)
  const totalPx = timelineWidth(maxSpan, scale, containerW)
  const ticks = computeTicks(maxSpan, scale)

  const zoom = (direction: 'in' | 'out') => setMsPerPx((v) => zoomScale(v ?? scale, direction))

  const changeSort = (next: WaterfallSort) => {
    setSort(next)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const jumpToEntry = (e: NormalizedEntry) => {
    setSelected(e.index)
    selectEntry(e.index)
  }

  return (
    <div role="tabpanel" id="tabpanel-waterfall" aria-labelledby="tab-waterfall" className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-surface px-2 py-1">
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
        <div role="group" aria-label="Sort requests" className="ml-auto flex items-center gap-0.5">
          <span className="mr-1 font-mono text-[10.5px] text-text-faint">Sort</span>
          {WATERFALL_SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={sort === s.value}
              onClick={() => changeSort(s.value)}
              className={sort === s.value ? 'btn-sm-accent' : 'btn-sm'}
              title={s.title}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-0.5">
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

      <TimingLegend />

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
