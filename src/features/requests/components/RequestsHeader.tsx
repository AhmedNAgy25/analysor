import { memo } from 'react'
import type { SortKey } from '../lib/requests'
import { FLEX_COLUMN, getColumn, resizeEdge } from '../lib/columns'
import { cx } from '../../../shared/lib/cx'
import { ColumnConfig } from './ColumnConfig'
import { ColumnResizer } from './ColumnResizer'

const HEADER_ALIGN: Record<string, string> = {
  status: 'justify-center',
  resource: 'justify-start text-left px-0.5',
  size: 'justify-end',
  time: 'justify-end',
  timeline: 'justify-start px-0.5',
}

export const RequestsHeader = memo(function RequestsHeader({
  sortKey,
  sortDir,
  onToggleSort,
  visibleColumns,
  gridTemplate,
}: {
  sortKey: SortKey
  sortDir: 1 | -1
  onToggleSort: (key: SortKey) => void
  visibleColumns: string[]
  gridTemplate: string
}) {
  return (
    <div className="relative border-b border-border bg-surface py-0.5">
      {/* Same px-1/pr-6 box and scrollbar gutter as each row, so header and row columns line up. */}
      <div
        data-col-grid
        className="grid shrink-0 items-center gap-0 overflow-hidden px-1 pr-6 font-mono text-[10px] font-semibold uppercase tracking-wide text-text-faint [scrollbar-gutter:stable]"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        {visibleColumns.map((id) => {
          const c = getColumn(id)
          if (!c) return null
          return (
            <div key={id} className="relative flex h-full items-center">
              <button
                type="button"
                onClick={() => c.sortKey && onToggleSort(c.sortKey)}
                disabled={!c.sortKey}
                className={cx(
                  'flex h-full w-full items-center gap-0.5 whitespace-nowrap',
                  c.sortKey ? 'cursor-pointer hover:text-text' : 'cursor-default',
                  HEADER_ALIGN[id],
                  sortKey === c.sortKey && 'text-accent',
                )}
              >
                {c.label}
                {c.sortKey && (
                  <span className="text-[8px]">{sortKey === c.sortKey ? (sortDir === 1 ? '▲' : '▼') : ''}</span>
                )}
              </button>
              {id !== FLEX_COLUMN && (
                <ColumnResizer id={id} edge={resizeEdge(visibleColumns, id)} visibleColumns={visibleColumns} />
              )}
            </div>
          )
        })}
      </div>
      
      {/* Absolute settings button on the right edge */}
      <div className="absolute right-1 top-0 bottom-0 flex items-center bg-surface pl-1">
        <ColumnConfig />
      </div>
    </div>
  )
})
