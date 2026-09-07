import { formatBytes } from '../../../shared/lib/format'
import { cx } from '../../../shared/lib/cx'

export interface StorageQuotaBarProps {
  totalBytes: number
  quotaBytes: number
  storageBackend: 'fs' | 'idb'
}

export function StorageQuotaBar({ totalBytes, quotaBytes, storageBackend }: StorageQuotaBarProps) {
  const usedPct = Math.min(100, (totalBytes / (quotaBytes || 1)) * 100)

  return (
    <div className="border-b border-border bg-surface px-4 py-3 shrink-0 flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 font-mono">
          <span className="font-semibold text-text">{formatBytes(totalBytes)}</span>
          <span className="text-text-faint">of {formatBytes(quotaBytes)} quota ({usedPct.toFixed(1)}%)</span>
        </div>
        <span className="rounded border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-mono text-text-dim">
          {storageBackend === 'fs' ? '.analysor/archives (Filesystem)' : 'Browser IndexedDB (Fallback)'}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-surface-3 overflow-hidden">
        <div
          className={cx('h-full transition-all duration-300', usedPct > 80 ? 'bg-warn' : 'bg-accent')}
          style={{ width: `${Math.max(1, usedPct)}%` }}
        />
      </div>
    </div>
  )
}
