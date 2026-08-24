import { REQUESTS_COLUMNS, REQUESTS_GRID, type SortKey } from '../../../lib/requests'
import { cx } from '../../../lib/cx'

export function RequestsHeader({
  sortKey,
  sortDir,
  onToggleSort,
}: {
  sortKey: SortKey
  sortDir: 1 | -1
  onToggleSort: (key: SortKey) => void
}) {
  return (
    <div
      className={`grid shrink-0 ${REQUESTS_GRID} items-center gap-0 border-b border-border bg-surface px-1 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-text-faint`}
    >
      {REQUESTS_COLUMNS.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onToggleSort(c.key)}
          className={cx(
            'flex items-center gap-0.5 whitespace-nowrap hover:text-text',
            c.headerClass,
            sortKey === c.key && 'text-accent',
          )}
        >
          {c.label}
          <span className="text-[8px]">
            {sortKey === c.key ? (sortDir === 1 ? '▲' : '▼') : ''}
          </span>
        </button>
      ))}
      <span className="px-0.5 text-[10px] font-semibold uppercase tracking-wide">Timeline</span>
    </div>
  )
}
