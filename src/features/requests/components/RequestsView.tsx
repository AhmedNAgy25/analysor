import { useEffect, useMemo, useRef, useCallback } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { buildGridTemplate } from '../lib/columns'
import { DEFAULT_FILTER, filterEntries } from '../../../shared/lib/filter'
import { sortEntries, type SortKey } from '../lib/requests'
import { computeRoi } from '../../summary'
import {
  clearPendingSelect,
  collapseAll,
  loadFiles,
  openEntry,
  setCursor,
  setFilter,
  setHoveredEntry,
  setSort,
  toggleExpand,
  useActiveHar,
  useStore,
} from '../../../store'
import { announce } from '../../../shared/lib/announce'
import { cx } from '../../../shared/lib/cx'
import { Empty } from '../../../shared/ui/ui'
import { UploadButton } from '../../ingest/components/UploadButton'
import { FilterBar } from './FilterBar'
import { RequestsHeader } from './RequestsHeader'
import { RequestsRow } from './RequestsRow'
import { RequestCard } from './RequestCard'
import { RequestsToolbar } from './RequestsToolbar'
import { useRequestShortcuts } from '../hooks/useRequestShortcuts'
import {
  detectPrimaryOrigin,
  filterNoise,
  countNoiseByType,
} from '../../../shared/lib/noise-filter.js'

const clearHover = () => setHoveredEntry(null)

/** How long the filter must stay unchanged before its result count is announced. */
const ANNOUNCE_DELAY_MS = 600

export function RequestsView() {
  const active = useActiveHar()
  const pendingSelect = useStore((s) => s.pendingSelect)
  const filter = useStore((s) => s.filter)
  const sort = useStore((s) => s.sort)
  const roiMode = useStore((s) => s.roiMode)
  const filterDevNoise = useStore((s) => s.filterDevNoise)
  const toggleDevNoise = useStore((s) => s.toggleDevNoise)
  const expanded = useStore((s) => s.expanded)
  const hoveredEntry = useStore((s) => s.hoveredEntry)
  const cursor = useStore((s) => s.cursor)
  const visibleColumns = useStore((s) => s.visibleColumns)
  const columnWidths = useStore((s) => s.columnWidths)
  const gridTemplate = useMemo(() => buildGridTemplate(visibleColumns, columnWidths), [visibleColumns, columnWidths])
  const scrollRef = useRef<HTMLDivElement>(null)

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

  const baseEntries = useMemo(() => {
    if (!active) return []
    if (!filterDevNoise) return active.har.entries
    return filterNoise(active.har.entries, {}, primaryOrigin)
  }, [active, filterDevNoise, primaryOrigin])

  const roiAnalysis = useMemo(
    () => (active && roiMode ? computeRoi(baseEntries) : null),
    [active, roiMode, baseEntries],
  )
  const roiMap = useMemo(() => {
    if (!roiAnalysis) return null
    return new Map(roiAnalysis.topRoiTargets.map((t) => [t.entryIndex, t]))
  }, [roiAnalysis])

  const filtered = useMemo(
    () => (active ? filterEntries(baseEntries, filter) : []),
    [active, baseEntries, filter],
  )
  const resultCount = filtered.length
  const totalCount = active?.har.entries.length ?? 0
  const announcedFilter = useRef(filter)
  useEffect(() => {
    if (announcedFilter.current === filter) return
    const timer = setTimeout(() => {
      announcedFilter.current = filter
      announce(`Showing ${resultCount} of ${totalCount} requests`)
    }, ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [filter, resultCount, totalCount])
  const sorted = useMemo(() => {
    if (roiMode && roiMap) {
      return [...filtered].sort((a, b) => {
        const scoreA = roiMap.get(a.index)?.roiScore ?? -1
        const scoreB = roiMap.get(b.index)?.roiScore ?? -1
        if (scoreB !== scoreA) return scoreB - scoreA
        return b.time - a.time
      })
    }
    return sortEntries(filtered, sort.key, sort.dir)
  }, [filtered, sort, roiMode, roiMap])
  const indexOfEntry = useMemo(
    () => new Map(sorted.map((e, i) => [e.index, i])),
    [sorted],
  )

  const virtualizer = useVirtualizer({
    count: sorted.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 32,
    overscan: 10,
  })

  useEffect(() => {
    if (pendingSelect === null || !active) return
    const pos = indexOfEntry.get(pendingSelect)
    if (pos !== undefined) {
      if (!expanded.has(pendingSelect)) toggleExpand(pendingSelect)
      setCursor(pendingSelect)
      virtualizer.scrollToIndex(pos, { align: 'center' })
      clearPendingSelect()
      return
    }
    if (JSON.stringify(filter) !== JSON.stringify(DEFAULT_FILTER)) {
      setFilter(DEFAULT_FILTER)
      return
    }
    clearPendingSelect()
  }, [pendingSelect, indexOfEntry, virtualizer, active, filter, expanded])

  useEffect(() => {
    if (cursor === null) return
    const pos = indexOfEntry.get(cursor)
    if (pos === undefined) {
      setCursor(null)
      return
    }
    virtualizer.scrollToIndex(pos, { align: 'auto' })
  }, [cursor, indexOfEntry, virtualizer])

  const toggleSort = useCallback((key: SortKey) => {
    setSort(key, sort.key === key && sort.dir === 1 ? -1 : 1)
  }, [sort.key, sort.dir])

  useRequestShortcuts(sorted, indexOfEntry)

  if (!active) {
    return (
      <Empty message="Load a HAR file to inspect requests">
        <UploadButton label="Add HAR file" onSelect={loadFiles} />
      </Empty>
    )
  }

  return (
    <div role="tabpanel" id="tabpanel-requests" aria-labelledby="tab-requests" data-col-root className="flex h-full min-h-0 flex-col">
      <FilterBar
        entries={baseEntries}
        filteredEntries={sorted}
        filter={filter}
        onChange={setFilter}
        resultCount={resultCount}
        totalCount={totalCount}
        filterDevNoise={filterDevNoise}
        onToggleDevNoise={toggleDevNoise}
        noiseCount={noiseTotal}
      />
      <RequestsToolbar
        entries={sorted}
        fileName={active.har.fileName}
        expandedCount={expanded.size}
        onCollapseAll={collapseAll}
      />
      <div className="hidden md:block">
        <RequestsHeader
          sortKey={sort.key}
          sortDir={sort.dir}
          onToggleSort={toggleSort}
          visibleColumns={visibleColumns}
          gridTemplate={gridTemplate}
        />
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
        {sorted.length === 0 ? (
          <Empty message="No requests match the current filters" />
        ) : (
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((vi) => {
              const e = sorted[vi.index]
              return (
                <div
                  key={vi.key}
                  data-index={vi.index}
                  ref={virtualizer.measureElement}
                  className={cx('absolute left-0 top-0 w-full', expanded.has(e.index) && 'pb-px')}
                  style={{ transform: `translateY(${vi.start}px)` }}
                >
                  <div className="hidden md:block">
                    <RequestsRow
                      e={e}
                      roiTarget={roiMap?.get(e.index)}
                      isExpanded={expanded.has(e.index)}
                      isHovered={hoveredEntry === e.index}
                      isCursor={cursor === e.index}
                      onOpen={openEntry}
                      onHoverEnter={setHoveredEntry}
                      onHoverLeave={clearHover}
                      visibleColumns={visibleColumns}
                      gridTemplate={gridTemplate}
                    />
                  </div>
                  <div className="block md:hidden">
                    <RequestCard
                      e={e}
                      roiTarget={roiMap?.get(e.index)}
                      isExpanded={expanded.has(e.index)}
                      isHovered={hoveredEntry === e.index}
                      isCursor={cursor === e.index}
                      onOpen={openEntry}
                      onHoverEnter={setHoveredEntry}
                      onHoverLeave={clearHover}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
