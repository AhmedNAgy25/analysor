import { NO_RESPONSE, type Stats } from '../lib/stats'
import { formatBytes } from '../../../shared/lib/format'
import { cx } from '../../../shared/lib/cx'

const GROUP_COLORS: Record<string, string> = {
  '2xx': 'bg-ok',
  '3xx': 'bg-cyan',
  '4xx': 'bg-warn',
  '5xx': 'bg-err',
  [NO_RESPONSE]: 'bg-err',
}

const PALETTE = ['bg-accent', 'bg-ok', 'bg-warn', 'bg-purple', 'bg-cyan', 'bg-err', 'bg-text-dim']

function barColor(key: string, group: string): string {
  if (group === 'status') return GROUP_COLORS[key] ?? 'bg-text-dim'
  const hash = [...key].reduce((a, c) => a + c.charCodeAt(0), 0)
  return PALETTE[hash % PALETTE.length]
}

export function Breakout({
  title,
  stats,
  group,
  onJump,
}: {
  title: string
  stats: Stats
  group: string
  onJump?: (key: string) => void
}) {
  const data = (() => {
    switch (group) {
      case 'status':
        return stats.byStatus
      case 'method':
        return stats.byMethod
      case 'domain':
        return stats.byDomain
      case 'type':
        return stats.byType
      case 'mime':
        return stats.byMime
      default:
        return stats.byInitiator
    }
  })()
  if (!data.length) return null
  const max = Math.max(...data.map((d) => d.count))
  const first = data[0]
  return (
    <div className="flex flex-col gap-1 border border-border rounded bg-surface p-2">
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-text-faint">{title}</h3>
      <div className="flex flex-col gap-1">
        {data.map((d) => (
          <div
            key={d.key}
            onClick={onJump ? () => onJump(d.key) : undefined}
            className={cx(
              'flex items-center gap-1.5',
              onJump && 'cursor-pointer rounded px-0.5 hover:bg-surface-2',
            )}
            title={onJump ? `Filter requests by ${d.key}` : undefined}
          >
            <span
              className={cx(
                'h-3 w-[7px] shrink-0 rounded-sm',
                group === 'method' ? 'bg-surface-3' : barColor(d.key, group),
              )}
            />
            <div className="relative h-3 flex-1 rounded-sm bg-surface-2">
              <div
                className={cx('absolute inset-y-0 left-0 rounded-sm', barColor(d.key, group))}
                style={{ width: `${Math.max((d.count / max) * 100, 1)}%` }}
              />
            </div>
            <span className="w-[118px] shrink-0 truncate font-mono text-[10.5px] text-text-dim" title={d.key}>
              {d.key}
            </span>
            <span className="w-[52px] shrink-0 text-right font-mono text-[10.5px] text-text">
              {d.count.toLocaleString()}
            </span>
            <span className="w-[58px] shrink-0 text-right font-mono text-[10.5px] text-text-faint">
              {formatBytes(d.bytes)}
            </span>
          </div>
        ))}
      </div>
      {first && (
        <span className="text-[9.5px] text-text-faint">
          Top: {first.key} ({Math.round((first.count / stats.total) * 100)}% of requests)
        </span>
      )}
    </div>
  )
}
