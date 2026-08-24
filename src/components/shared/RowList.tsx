import type { NormalizedEntry } from '../../lib/har'
import { MethodBadge } from './ui'

export function RowList({
  title,
  entries,
  render,
  onSelect,
}: {
  title: string
  entries: NormalizedEntry[]
  render: (e: NormalizedEntry) => string
  onSelect: (index: number) => void
}) {
  if (!entries.length) return null
  return (
    <div className="flex flex-col">
      <h3 className="px-2 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-faint">
        {title}
      </h3>
      <div className="flex flex-col">
        {entries.slice(0, 8).map((e) => (
          <div
            key={e.index}
            className="flex items-center gap-1.5 px-2 py-0.5 hover:bg-surface-2 cursor-pointer"
            onClick={() => onSelect(e.index)}
          >
            <MethodBadge method={e.method} />
            <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-text-dim">
              {e.url.pathname || '/'}
            </span>
            <span className="shrink-0 font-mono text-[10.5px] text-text-dim">{render(e)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
