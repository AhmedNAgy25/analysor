import { useEffect, useMemo, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { buildGridTemplate } from '../../../lib/columns'
import { DEFAULT_FILTER, filterEntries } from '../../../lib/stats'
import { sortEntries, type SortKey } from '../../../lib/requests'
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
import { cx } from '../../../lib/cx'
import { Empty } from '../../shared/ui'
import { UploadButton } from '../../shared/UploadButton'
import { FilterBar } from './FilterBar'
import { RequestsHeader } from './RequestsHeader'
import { RequestsRow } from './RequestsRow'
import { RequestCard } from './RequestCard'
import { RequestsToolbar } from './RequestsToolbar'

const clearHover = () => setHoveredEntry(null)

export function RequestsView() {
  const active = useActiveHar()
  const pendingSelect = useStore((s) => s.pendingSelect)
  const filter = useStore((s) => s.filter)
  const sort = useStore((s) => s.sort)
  const expanded = useStore((s) => s.expanded)
  const hoveredEntry = useStore((s) => s.hoveredEntry)
  const cursor = useStore((s) => s.cursor)
  const visibleColumns = useStore((s) => s.visibleColumns)
  const columnWidths = useStore((s) => s.columnWidths)
  const gridTemplate = useMemo(() => buildGridTemplate(visibleColumns, columnWidths), [visibleColumns, columnWidths])
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(
    () => (active ? filterEntries(active.har.entries, filter) : []),
    [active, filter],
  )
  const sorted = useMemo(
    () => sortEntries(filtered, sort.key, sort.dir),
    [filtered, sort],
  )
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') (document.activeElement as HTMLElement)?.blur()
        return
      }
      if (e.key === 'Escape') {
        if (expanded.size) collapseAll()
        else setCursor(null)
        return
      }
      if (!sorted.length) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const cur = cursor !== null ? indexOfEntry.get(cursor) : null
        if (cur === undefined || cur === null) {
          setCursor(sorted[0].index)
          return
        }
        const next =
          e.key === 'ArrowDown' ? Math.min(cur + 1, sorted.length - 1) : Math.max(cur - 1, 0)
        setCursor(sorted[next].index)
      } else if (e.key === 'Enter' && cursor !== null) {
        openEntry(cursor)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sorted, indexOfEntry, cursor, expanded])

  if (!active) {
    return (
      <Empty message="Load a HAR file to inspect requests">
        <UploadButton label="Add HAR file" onSelect={loadFiles} />
      </Empty>
    )
  }

  const toggleSort = (key: SortKey) =>
    setSort(key, sort.key === key && sort.dir === 1 ? -1 : 1)

  return (
    <div role="tabpanel" id="tabpanel-requests" aria-labelledby="tab-requests" className="flex h-full min-h-0 flex-col">
      <FilterBar
        entries={active.har.entries}
        filter={filter}
        onChange={setFilter}
        resultCount={filtered.length}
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

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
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
