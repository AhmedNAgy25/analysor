import type { SystemDiagnostics } from '../../lib/diagnostics'
import { formatBytes } from '../../../../shared/lib/format'

interface WorkerTabProps {
  diag: SystemDiagnostics | null
}

export function WorkerTab({ diag }: WorkerTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-semibold text-text-faint">Worker Script</span>
          <span className="font-mono text-xs font-bold text-accent">{diag?.worker.workerScript}</span>
        </div>
        <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-semibold text-text-faint">Worker Status</span>
          <span className="font-mono text-xs font-bold text-ok">{diag?.worker.status}</span>
        </div>
      </div>

      <div className="rounded border border-border bg-surface-2/40 p-3 flex flex-col gap-2">
        <span className="text-xs font-semibold text-text">JavaScript RAM Heap Memory</span>
        {diag?.worker.usedJSHeapSize ? (
          <div className="flex flex-col gap-1 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-text-dim">Used JS Heap</span>
              <span className="text-accent font-semibold">{formatBytes(diag.worker.usedJSHeapSize)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-dim">Total Allocated JS Heap</span>
              <span className="text-text font-semibold">{formatBytes(diag.worker.totalJSHeapSize ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-dim">JS Heap Limit</span>
              <span className="text-text-faint">{formatBytes(diag.worker.jsHeapSizeLimit ?? 0)}</span>
            </div>
          </div>
        ) : (
          <span className="text-xs text-text-faint">
            Memory API is restricted by your browser vendor (`performance.memory` non-standard).
          </span>
        )}
      </div>

      <div className="rounded border border-border bg-surface-2/40 p-3 flex flex-col gap-1 text-xs">
        <span className="font-semibold text-text">Environment Diagnostics</span>
        <span className="font-mono text-[11px] text-text-dim">
          Viewport Resolution: {window.innerWidth}x{window.innerHeight} px
        </span>
        <span className="font-mono text-[11px] text-text-dim truncate" title={navigator.userAgent}>
          User Agent: {navigator.userAgent}
        </span>
      </div>
    </div>
  )
}
