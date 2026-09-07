import { X } from 'lucide-react'
import { useStore, setActive, toggleCompare } from '../../../store/index'
import { cx } from '../../../shared/lib/cx'

export function FileTabs({
  onRemoveFile,
}: {
  onRemoveFile: (id: string) => void
}) {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const compareId = useStore((s) => s.compareId)

  if (files.length === 0) return null

  return (
    <div
      className="flex w-full min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden scrollbar-hide py-0.5 flex-nowrap"
      style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
    >
      {files.map((f) => {
        const isActive = f.id === activeId
        const isCompare = f.id === compareId
        return (
          <div
            key={f.id}
            className={cx(
              'group flex h-7 shrink-0 items-center gap-0 rounded-md border pl-2.5 pr-1 text-[11px] whitespace-nowrap select-none transition-all',
              isActive
                ? 'border-accent/30 bg-surface text-text shadow-sm ring-1 ring-accent/10'
                : isCompare
                  ? 'border-warn/30 bg-warn/10 text-text shadow-sm ring-1 ring-warn/10'
                  : 'border-border bg-surface-2/80 text-text-dim hover:border-border-2 hover:bg-surface hover:text-text',
            )}
          >
            {/* Main tab button — dot + filename (switch active) */}
            <button
              type="button"
              onClick={() => setActive(f.id)}
              className="flex min-w-0 items-center gap-1.5 cursor-pointer"
              title={`Switch active to ${f.name}`}
            >
              <span
                className={cx(
                  'h-2 w-2 shrink-0 rounded-full transition-colors',
                  isActive
                    ? 'bg-accent shadow-[0_0_0_3px_var(--color-accent-bg)]'
                    : isCompare
                      ? 'bg-warn shadow-[0_0_0_3px_var(--color-warn-bg)]'
                      : 'bg-text-faint/55 group-hover:bg-text-faint',
                )}
                aria-hidden="true"
              />
              <span className="max-w-[148px] truncate font-medium leading-none tracking-[-0.01em]">{f.name}</span>
            </button>

            {/* subtle divider between filename and actions */}
            <span className="mx-1.5 h-3.5 w-px shrink-0 bg-border/60 group-hover:bg-border/80" aria-hidden="true" />

            {/* Compare toggle — single control, no duplicate badge */}
            <button
              type="button"
              onClick={() => toggleCompare(f.id)}
              className={cx(
                'inline-flex h-5 shrink-0 items-center justify-center rounded px-1.5 font-mono text-[10px] font-semibold leading-none transition-colors cursor-pointer border',
                isCompare
                  ? 'border-warn/40 bg-warn text-white shadow-xs hover:bg-warn/90'
                  : 'border-border bg-surface text-text-faint hover:border-warn/30 hover:bg-warn/10 hover:text-warn',
              )}
              title={isCompare ? 'Remove from compare' : 'Compare with active'}
              aria-pressed={isCompare}
            >
              {isCompare ? 'VS' : '+VS'}
            </button>

            {/* Close — proper X icon, centered, err hover, no extra outer border */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onRemoveFile(f.id)
              }}
              className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-text-faint/70 hover:bg-err/10 hover:text-err active:bg-err/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-err/30"
              title="Remove file"
              aria-label={`Remove ${f.name}`}
            >
              <X className="h-3 w-3" strokeWidth={2.5} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
