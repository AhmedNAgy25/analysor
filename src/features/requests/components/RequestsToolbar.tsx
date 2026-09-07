import type { NormalizedEntry } from '../../../shared/types/har'
import { exportCsv, exportJson } from '../../ingest/lib/export'
import { memo } from 'react'
import { useStore, setSort } from '../../../store'
import { Select } from '../../../shared/ui/Select'

const SORT_OPTIONS = [
  { value: 'time_desc', label: 'Time (slowest)' },
  { value: 'time_asc', label: 'Time (fastest)' },
  { value: 'size_desc', label: 'Size (largest)' },
  { value: 'size_asc', label: 'Size (smallest)' },
  { value: 'status_desc', label: 'Status (highest)' },
  { value: 'status_asc', label: 'Status (lowest)' },
]

export const RequestsToolbar = memo(function RequestsToolbar({
  entries,
  fileName,
  expandedCount,
  onCollapseAll,
}: {
  entries: NormalizedEntry[]
  fileName: string
  expandedCount: number
  onCollapseAll: () => void
}) {
  const sort = useStore((s) => s.sort)
  
  const handleSortChange = (val: string) => {
    const [key, dir] = val.split('_')
    setSort(key as any, dir === 'desc' ? -1 : 1)
  }

  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-surface-2 px-1 py-1">
      <div className="md:hidden">
        <Select
          value={`${sort.key}_${sort.dir === -1 ? 'desc' : 'asc'}`}
          onChange={handleSortChange}
          options={SORT_OPTIONS}
          placeholder="Sort requests"
          className="w-[130px] h-7"
        />
      </div>
      <button
        type="button"
        onClick={() => exportCsv(entries, fileName)}
        className="btn-sm"
      >
        CSV
      </button>
      <button
        type="button"
        onClick={() => exportJson(entries, fileName)}
        className="btn-sm"
      >
        JSON
      </button>
      <span className="px-1 text-[10px] text-text-faint hidden sm:inline">
        exports the filtered &amp; sorted list
      </span>
      {expandedCount > 0 && (
        <button
          type="button"
          onClick={onCollapseAll}
          className="btn-sm-accent ml-auto"
        >
          Collapse all ({expandedCount})
        </button>
      )}
    </div>
  )
})
