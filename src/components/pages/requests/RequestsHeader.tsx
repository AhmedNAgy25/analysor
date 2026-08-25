import { memo } from 'react'
import type { SortKey } from '../../../lib/requests'
import { COLUMNS } from '../../../lib/columns'
import { cx } from '../../../lib/cx'
import { ColumnConfig } from './ColumnConfig'
import { useStore } from '../../../store'
import { useRef } from 'react'

function ColumnResizer({ id, minWidth, defaultWidth }: { id: string; minWidth: number; defaultWidth: number }) {
  const columnWidths = useStore(s => s.columnWidths)
  const setColumnWidth = useStore(s => s.setColumnWidth)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    startX.current = e.clientX
    startWidth.current = columnWidths[id] || defaultWidth

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startX.current
      const newWidth = Math.max(minWidth, startWidth.current + delta)
      setColumnWidth(id, newWidth)
    }

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  return (
    <div
      className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-accent/40 z-10 -mr-1"
      onMouseDown={handleMouseDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        setColumnWidth(id, defaultWidth)
      }}
    />
  )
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
    <div className="relative border-b border-border bg-surface px-1 py-0.5">
      <div
        className="grid shrink-0 items-center gap-0 font-mono text-[10px] font-semibold uppercase tracking-wide text-text-faint pr-6"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        {visibleColumns.map((id) => {
          const c = COLUMNS.find((col) => col.id === id)
          if (!c) return null
          
          if (id === 'timeline') {
            return (
              <span key={id} className="px-0.5 font-semibold uppercase tracking-wide">
                Timeline
              </span>
            )
          }

          let headerClass = ''
          if (id === 'status') headerClass = 'justify-center'
          if (id === 'resource') headerClass = 'justify-start text-left px-0.5'
          if (id === 'size' || id === 'time') headerClass = 'justify-end'

          return (
            <div key={id} className="relative flex items-center h-full">
              <button
                type="button"
                onClick={() => c.sortKey && onToggleSort(c.sortKey)}
                disabled={!c.sortKey}
                className={cx(
                  'flex items-center gap-0.5 whitespace-nowrap h-full w-full',
                  c.sortKey ? 'hover:text-text cursor-pointer' : 'cursor-default',
                  headerClass,
                  sortKey === c.sortKey && 'text-accent',
                )}
              >
                {c.label}
                {c.sortKey && (
                  <span className="text-[8px]">
                    {sortKey === c.sortKey ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </span>
                )}
              </button>
              {id !== 'resource' && (
                <ColumnResizer id={id} minWidth={c.minWidth} defaultWidth={c.defaultWidth} />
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
