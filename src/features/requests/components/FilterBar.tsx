import { Zap } from 'lucide-react'
import type { NormalizedEntry } from '../../../shared/types/har'
import type { FilterState } from '../../../shared/lib/filter'
import { DEFAULT_FILTER } from '../../../shared/lib/filter'
import { exportFilteredHar } from '../../ingest/lib/export'
import { useActiveHar, useStore } from '../../../store'
import { Icon } from '../../../shared/ui/ui'
import { PresetPills } from './filter/PresetPills'
import { SelectFilters } from './filter/SelectFilters'
import { NumericFilters } from './filter/NumericFilters'
import { ToggleFilters } from './filter/ToggleFilters'
import { memo } from 'react'

export const FilterBar = memo(function FilterBar({
  entries,
  filteredEntries,
  filter,
  onChange,
  resultCount,
  totalCount,
  filterDevNoise,
  onToggleDevNoise,
  noiseCount,
}: {
  /** All entries, used to build the filter option lists. */
  entries: NormalizedEntry[]
  /** Entries matching the current filter; this is what "Export Filtered HAR" writes. */
  filteredEntries: NormalizedEntry[]
  filter: FilterState
  onChange: (f: FilterState) => void
  resultCount: number
  totalCount?: number
  filterDevNoise?: boolean
  onToggleDevNoise?: () => void
  noiseCount?: number
}) {
  const activeHar = useActiveHar()
  const roiMode = useStore((s) => s.roiMode)
  const setRoiMode = useStore((s) => s.setRoiMode)

  const hasActiveFilters =
    filter.q !== '' ||
    filter.pageRef !== '' ||
    filter.status !== '' ||
    filter.method !== '' ||
    filter.type !== '' ||
    filter.domain !== '' ||
    filter.initiator !== '' ||
    filter.protocol !== '' ||
    filter.cacheStatus !== '' ||
    filter.minBytes !== '' ||
    filter.maxTimeMs !== '' ||
    filter.minTtfbMs !== '' ||
    filter.hasBody ||
    filter.hasCookies ||
    filter.errorsOnly

  return (
    <div className="flex flex-col gap-1.5 border-b border-border bg-surface px-2 py-1.5 shrink-0 select-none">
      <PresetPills
        filter={filter}
        onChange={onChange}
        resultCount={resultCount}
        totalCount={totalCount ?? entries.length}
        roiMode={roiMode}
        onToggleRoi={() => setRoiMode(!roiMode)}
        filterDevNoise={filterDevNoise}
        onToggleDevNoise={onToggleDevNoise}
        noiseCount={noiseCount}
      />

      {/* Main Filter Controls Row */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-1.5 w-full">
        <div className="relative flex items-center w-full sm:w-auto shrink-0">
          <Icon name="search" className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-text-faint z-10" />
          <input
            id="request-search"
            type="text"
            value={filter.q}
            onChange={(e) => onChange({ ...filter, q: e.target.value })}
            placeholder="Search URL, headers, query, body…  (quotes = exact)"
            aria-label="Search requests"
            className="field w-full sm:w-[260px] pl-7 pr-2 font-mono text-text placeholder:text-text-faint"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide w-full pb-1 sm:pb-0 sm:w-auto sm:overflow-visible sm:flex-wrap">
          <SelectFilters entries={entries} filter={filter} onChange={onChange} pages={activeHar?.har.pages} />
          <NumericFilters filter={filter} onChange={onChange} />
          <ToggleFilters filter={filter} onChange={onChange} />

          {hasActiveFilters && (
            <div className="sm:ml-auto flex items-center gap-1 shrink-0">
              {activeHar && (
                <button
                  type="button"
                  onClick={() => exportFilteredHar(filteredEntries, activeHar.name, activeHar.har.pages)}
                  className="btn-sm hover:border-accent/60 hover:text-accent text-text font-semibold flex items-center gap-1 cursor-pointer"
                  title="Download filtered HAR capture"
                >
                  <Zap className="h-3 w-3 text-accent" /> Export Filtered HAR ({filteredEntries.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange({ ...DEFAULT_FILTER })}
                className="btn-sm hover:border-err/60 hover:text-err text-text-faint cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
)