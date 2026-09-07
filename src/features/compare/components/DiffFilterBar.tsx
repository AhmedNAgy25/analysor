import { Icon } from '../../../shared/ui/ui'
import { cx } from '../../../shared/lib/cx'

export interface DiffFilterBarProps {
  kindFilter: 'all' | 'changed' | 'added' | 'removed'
  onKindFilterChange: (k: 'all' | 'changed' | 'added' | 'removed') => void
  searchQuery: string
  onSearchQueryChange: (q: string) => void
  totalDiffCount: number
  changedCount: number
  addedCount: number
  removedCount: number
}

export function DiffFilterBar({
  kindFilter,
  onKindFilterChange,
  searchQuery,
  onSearchQueryChange,
  totalDiffCount,
  changedCount,
  addedCount,
  removedCount,
}: DiffFilterBarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-border bg-surface px-2 py-1.5 shrink-0">
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide w-full sm:w-auto pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => onKindFilterChange('all')}
          className={cx(
            'btn-sm h-6 text-[11px]',
            kindFilter === 'all' ? 'bg-surface-3 text-text font-semibold border-accent/40' : 'text-text-dim',
          )}
        >
          All ({totalDiffCount})
        </button>
        <button
          type="button"
          onClick={() => onKindFilterChange('changed')}
          className={cx(
            'btn-sm h-6 text-[11px]',
            kindFilter === 'changed' ? 'bg-warn/15 text-warn font-semibold border-warn/40' : 'text-text-dim',
          )}
        >
          Changed (~{changedCount})
        </button>
        <button
          type="button"
          onClick={() => onKindFilterChange('added')}
          className={cx(
            'btn-sm h-6 text-[11px]',
            kindFilter === 'added' ? 'bg-ok/15 text-ok font-semibold border-ok/40' : 'text-text-dim',
          )}
        >
          Added (+{addedCount})
        </button>
        <button
          type="button"
          onClick={() => onKindFilterChange('removed')}
          className={cx(
            'btn-sm h-6 text-[11px]',
            kindFilter === 'removed' ? 'bg-err/15 text-err font-semibold border-err/40' : 'text-text-dim',
          )}
        >
          Removed (−{removedCount})
        </button>
      </div>

      <div className="relative flex items-center w-full sm:w-auto sm:ml-auto">
        <Icon name="search" className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-text-faint z-10" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Search diff entries…"
          className="field w-full sm:w-[200px] pl-7 pr-2 font-mono text-text placeholder:text-text-faint"
        />
      </div>
    </div>
  )
}
