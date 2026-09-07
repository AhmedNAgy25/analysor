import type { NormalizedEntry } from '../types/har'
import { cx } from '../lib/cx'
import { formatMs } from '../lib/format'
import { TIMING_SEGMENTS } from '../../features/waterfall/lib/timings'

export function TimingBar({
  e,
  compact = false,
  showLegend = false,
}: {
  e: NormalizedEntry
  compact?: boolean
  showLegend?: boolean
}) {
  const total = Math.max(e.time, 1)
  const parts = TIMING_SEGMENTS.map((s) => ({ ...s, ms: e.timings[s.key] }))
  const minWidthPct = compact ? 0.4 : 0.6
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div
        className={cx('flex w-full overflow-hidden rounded-sm bg-surface-2', compact ? 'h-2' : 'h-5')}
      >
        {parts.map((p) =>
          p.ms > 0 ? (
            <div
              key={p.key}
              className={cx('h-full', !compact && 'transition-all')}
              style={{
                width: `${Math.max((p.ms / total) * 100, minWidthPct)}%`,
                background: p.color,
              }}
              title={`${compact ? p.key : p.label}: ${formatMs(p.ms)}`}
            />
          ) : null,
        )}
      </div>
      {showLegend && (
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          {parts.some((p) => p.ms > 0) ? (
            parts
              .filter((p) => p.ms > 0)
              .map((p) => (
                <span
                  key={p.key}
                  className="flex items-center gap-1 font-mono text-[10.5px] text-text-dim"
                >
                  <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
                  {p.label} <span className="text-text">{formatMs(p.ms)}</span>
                </span>
              ))
          ) : (
            <span className="text-[10.5px] text-text-faint">No timing data</span>
          )}
        </div>
      )}
    </div>
  )
}
