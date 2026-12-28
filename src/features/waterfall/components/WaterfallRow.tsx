import type { Ref } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import { cx } from '../../../shared/lib/cx'
import { MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { formatMs } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url'
import { TIMING_SEGMENTS } from '../lib/timings'

export function WaterfallRow({
  ref,
  tabIndex,
  onFocus,
  e,
  startMs,
  msPerPx,
  selected,
  hovered,
  onSelect,
  onHover,
}: {
  ref?: Ref<HTMLButtonElement>
  tabIndex: number
  onFocus: () => void
  e: NormalizedEntry
  startMs: number
  msPerPx: number
  selected: boolean
  hovered: boolean
  onSelect: () => void
  onHover: (index: number | null) => void
}) {
  const offset = Math.max((e.startedAt - startMs) / msPerPx, 0)
  const segments: { key: string; ms: number; left: number; color: string }[] = []
  {
    let cursor = offset
    for (const s of TIMING_SEGMENTS) {
      const ms = e.timings[s.key]
      if (ms <= 0) continue
      segments.push({ key: s.key, ms, left: cursor, color: s.color })
      cursor += ms / msPerPx
    }
  }
  return (
    <button
      type="button"
      ref={ref}
      tabIndex={tabIndex}
      onFocus={onFocus}
      aria-label={`${e.method} ${displayHost(e.url)}${e.url.pathname}, status ${e.status}, ${formatMs(e.time)}`}
      className={cx(
        'group grid w-full grid-cols-[250px_1fr] text-left border-b border-border/40 hover:bg-surface-2 cursor-pointer',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
        selected && 'bg-accent-dim/10',
        hovered && !selected && 'bg-accent-dim/20',
        e.status >= 400 || e.error ? 'bg-err/[0.05]' : 'bg-surface',
      )}
      onClick={onSelect}
      onMouseEnter={() => onHover(e.index)}
      onMouseLeave={() => onHover(null)}
    >
      <span
        className={cx(
          'sticky left-0 z-[1] flex min-w-0 items-center gap-1 border-r border-border bg-surface px-1.5',
          'group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 group-focus-visible:outline-accent',
        )}
      >
        <MethodBadge method={e.method} />
        <StatusBadge status={e.status} />
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-text-dim" dir="ltr" title={e.url.full}>
          <span className="text-text-faint">{displayHost(e.url)}</span>
          {e.url.pathname}
        </span>
        <span className="shrink-0 font-mono text-[9.5px] text-text-faint">{formatMs(e.time)}</span>
      </span>
      <span className="relative h-[22px] min-w-[400px]">
        {segments.map((s) => (
          <span
            key={s.key}
            className="absolute top-1 h-[14px] rounded-[2px]"
            style={{
              left: s.left,
              width: Math.max(s.ms / msPerPx, 1.5),
              background: s.color,
              opacity: 0.85,
            }}
            title={`${s.key}: ${formatMs(s.ms)}`}
          />
        ))}
      </span>
    </button>
  )
}
