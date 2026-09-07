import { Trash2 } from 'lucide-react'
import type { SystemDiagnostics } from '../../lib/diagnostics'
import { formatBytes } from '../../../../shared/lib/format'

interface LocalStorageTabProps {
  diag: SystemDiagnostics | null
  onClear: () => void
}

export function LocalStorageTab({ diag, onClear }: LocalStorageTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-text">LocalStorage Entries</span>
          <span className="text-xs text-text-faint font-mono">
            ({diag?.localStorage.itemCount} items, {formatBytes(diag?.localStorage.totalBytes ?? 0)})
          </span>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="btn-sm text-err hover:bg-err/10 border-err/30 flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="h-3 w-3 text-err" /> Clear LocalStorage
        </button>
      </div>

      {!diag?.localStorage.items.length ? (
        <div className="rounded border border-border bg-surface-2/30 p-6 text-center text-xs text-text-faint">
          LocalStorage is currently empty.
        </div>
      ) : (
        <div className="rounded border border-border divide-y divide-border/60 overflow-hidden font-mono text-xs">
          {diag.localStorage.items.map((item, idx) => (
            <div key={idx} className="flex flex-col gap-1 p-2.5 bg-surface hover:bg-surface-2 transition-colors">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-accent">{item.key}</span>
                <span className="text-text-faint">{formatBytes(item.sizeBytes)}</span>
              </div>
              <pre className="max-h-20 overflow-x-auto rounded bg-surface-3 p-1.5 text-[10.5px] text-text-dim whitespace-pre-wrap">
                {item.value}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
