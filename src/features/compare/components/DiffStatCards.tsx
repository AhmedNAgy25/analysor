import type { Stats } from '../../summary/lib/stats'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { cx } from '../../../shared/lib/cx'

export interface DiffStatCardsProps {
  activeStats: Stats
  compareStats: Stats
  totalDiffCount: number
  changedCount: number
  addedCount: number
  removedCount: number
}

export function DiffStatCards({
  activeStats,
  compareStats,
  totalDiffCount,
  changedCount,
  addedCount,
  removedCount,
}: DiffStatCardsProps) {
  const reqDiff = compareStats.total - activeStats.total
  const bytesDiff = compareStats.totalBytes - activeStats.totalBytes
  const timeDiff = compareStats.avgTime - activeStats.avgTime

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 p-2 bg-surface-2/50 border-b border-border shrink-0">
      <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
        <span className="text-[10px] uppercase font-medium text-text-faint">Total Requests</span>
        <span className="font-mono text-sm font-semibold text-text">
          {activeStats.total.toLocaleString()} → {compareStats.total.toLocaleString()}
        </span>
        <span className={cx('text-[10.5px] font-mono', reqDiff >= 0 ? 'text-ok' : 'text-err')}>
          {reqDiff >= 0 ? `+${reqDiff}` : reqDiff} requests
        </span>
      </div>

      <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
        <span className="text-[10px] uppercase font-medium text-text-faint">Total Transfer</span>
        <span className="font-mono text-sm font-semibold text-text">
          {formatBytes(activeStats.totalBytes)} → {formatBytes(compareStats.totalBytes)}
        </span>
        <span className={cx('text-[10.5px] font-mono', bytesDiff <= 0 ? 'text-ok' : 'text-err')}>
          {bytesDiff >= 0 ? `+${formatBytes(bytesDiff)}` : `−${formatBytes(Math.abs(bytesDiff))}`}
        </span>
      </div>

      <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
        <span className="text-[10px] uppercase font-medium text-text-faint">Avg Response Time</span>
        <span className="font-mono text-sm font-semibold text-text">
          {formatMs(activeStats.avgTime)} → {formatMs(compareStats.avgTime)}
        </span>
        <span className={cx('text-[10.5px] font-mono', timeDiff <= 0 ? 'text-ok' : 'text-err')}>
          {timeDiff >= 0 ? `+${formatMs(timeDiff)} slower` : `−${formatMs(Math.abs(timeDiff))} faster`}
        </span>
      </div>

      <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
        <span className="text-[10px] uppercase font-medium text-text-faint">Changes Summary</span>
        <span className="font-mono text-sm font-semibold text-text">
          {totalDiffCount.toLocaleString()} differences
        </span>
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <span className="text-warn">~{changedCount} changed</span>
          <span className="text-ok">+{addedCount} added</span>
          <span className="text-err">−{removedCount} removed</span>
        </div>
      </div>
    </div>
  )
}
