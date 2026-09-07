import { Trash2 } from 'lucide-react'
import type { SystemDiagnostics } from '../../lib/diagnostics'
import { formatBytes } from '../../../../shared/lib/format'

interface IndexedDbTabProps {
  diag: SystemDiagnostics | null
  onPurge: () => void
}

export function IndexedDbTab({ diag, onPurge }: IndexedDbTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-semibold text-text-faint">Database Name</span>
          <span className="font-mono text-xs font-bold text-accent">{diag?.indexedDb.dbName}</span>
        </div>
        <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-semibold text-text-faint">Persisted Files</span>
          <span className="font-mono text-xs font-bold text-text">{diag?.indexedDb.fileCount} file(s)</span>
        </div>
        <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-semibold text-text-faint">Total Size</span>
          <span className="font-mono text-xs font-bold text-purple">
            {formatBytes(diag?.indexedDb.totalBytes ?? 0)}
          </span>
        </div>
      </div>

      {diag?.indexedDb.estimate.quotaBytes && (
        <div className="flex flex-col gap-1 rounded border border-border bg-surface-2/40 p-2.5 text-xs">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-text-dim font-medium">Browser Storage Quota</span>
            <span className="font-mono text-text-faint">
              {formatBytes(diag.indexedDb.estimate.usageBytes ?? 0)} / {formatBytes(diag.indexedDb.estimate.quotaBytes)}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-3 overflow-hidden">
            <div
              className="h-full bg-accent transition-all"
              style={{
                width: `${Math.min(
                  100,
                  ((diag.indexedDb.estimate.usageBytes ?? 0) / (diag.indexedDb.estimate.quotaBytes || 1)) * 100,
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text">Stored HAR Files in IndexedDB</span>
        <button
          type="button"
          onClick={onPurge}
          className="btn-sm text-err hover:bg-err/10 border-err/30 flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="h-3 w-3 text-err" /> Purge IndexedDB
        </button>
      </div>

      {!diag?.indexedDb.files.length ? (
        <div className="rounded border border-border bg-surface-2/30 p-6 text-center text-xs text-text-faint">
          No HAR files currently saved in IndexedDB.
        </div>
      ) : (
        <div className="rounded border border-border divide-y divide-border/60 overflow-hidden font-mono text-xs">
          {diag.indexedDb.files.map((f) => (
            <div key={f.id} className="flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-2 transition-colors">
              <span className="font-semibold text-text">{f.name}</span>
              <div className="flex items-center gap-3 text-[11px] text-text-dim">
                <span>{f.entryCount} entries</span>
                <span>{formatBytes(f.size)}</span>
                <span className="text-accent">{f.parseMs}ms parse</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
