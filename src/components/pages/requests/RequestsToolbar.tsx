import type { NormalizedEntry } from '../../../lib/har'
import { exportCsv, exportJson } from '../../../lib/export'

export function RequestsToolbar({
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
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-surface-2 px-1">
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
      <span className="px-1 text-[10px] text-text-faint">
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
}
