import { useStore, setActive, toggleCompare } from '../../store/index'
import { cx } from '../../lib/cx'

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
    <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
      {files.map((f) => {
        const isActive = f.id === activeId
        const isCompare = f.id === compareId
        return (
          <span
            key={f.id}
            className={cx(
              'group flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] whitespace-nowrap transition-all select-none',
              isActive
                ? 'border-accent/60 bg-accent/15 text-text font-medium shadow-sm'
                : isCompare
                  ? 'border-warn/60 bg-warn/15 text-text font-medium shadow-sm'
                  : 'border-border bg-surface-2 text-text-dim hover:text-text hover:bg-surface-3',
            )}
          >
            <button
              type="button"
              onClick={() => setActive(f.id)}
              className="flex items-center gap-1 cursor-pointer"
              title={`Switch active to ${f.name}`}
            >
              <span
                className={cx(
                  'h-1.5 w-1.5 rounded-full',
                  isActive ? 'bg-accent' : isCompare ? 'bg-warn' : 'bg-text-faint',
                )}
              />
              <span className="max-w-[130px] truncate">{f.name}</span>
            </button>

            {isCompare && (
              <span className="rounded bg-warn/30 px-1 py-0.2 text-[9px] font-bold text-warn" title="Comparing">
                VS
              </span>
            )}

            <button
              type="button"
              onClick={() => toggleCompare(f.id)}
              className={cx(
                'px-1 text-[10px] font-mono rounded transition-colors',
                isCompare ? 'text-warn font-bold hover:bg-warn/20' : 'text-text-faint hover:text-warn hover:bg-surface-3',
              )}
              title={isCompare ? 'Remove from compare' : 'Compare with active'}
            >
              {isCompare ? 'VS' : '+VS'}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onRemoveFile(f.id)
              }}
              className="btn-sm touch-target h-6 w-6 justify-center p-0 text-text-faint hover:bg-err/10 hover:text-err shrink-0 ml-1"
              title="Remove file"
            >
              ×
            </button>
          </span>
        )
      })}
    </div>
  )
}
