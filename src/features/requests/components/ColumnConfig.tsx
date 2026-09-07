import { useState, useRef, useEffect } from 'react'
import { Columns } from 'lucide-react'
import { COLUMNS } from '../lib/columns'
import { useStore, setVisibleColumns, resetColumns } from '../../../store'
import { cx } from '../../../shared/lib/cx'

export function ColumnConfig() {
  const [open, setOpen] = useState(false)
  const visibleColumns = useStore((s) => s.visibleColumns)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClick)
      return () => document.removeEventListener('mousedown', handleClick)
    }
  }, [open])

  const toggle = (id: string) => {
    if (visibleColumns.includes(id)) {
      setVisibleColumns(visibleColumns.filter((c) => c !== id))
    } else {
      // Preserve order from COLUMNS array
      const next = COLUMNS.map((c) => c.id).filter(
        (cid) => cid === id || visibleColumns.includes(cid)
      )
      setVisibleColumns(next)
    }
  }

  return (
    <div className="relative inline-flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'btn-sm h-6 px-1.5 text-text-faint hover:text-text',
          open && 'bg-surface-3 text-text'
        )}
        title="Configure Columns"
      >
        <Columns className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-border bg-surface shadow-xl z-50 overflow-hidden animate-fadeIn select-none">
          <div className="bg-surface-2 px-3 py-1.5 text-[10.5px] font-semibold text-text-faint uppercase tracking-wider border-b border-border">
            Visible Columns
          </div>
          <div className="flex flex-col p-1.5 max-h-[300px] overflow-y-auto">
            {COLUMNS.map((c) => (
              <label
                key={c.id}
                className={cx(
                  'flex items-center gap-2 rounded px-2 py-1.5 text-xs font-medium cursor-pointer hover:bg-surface-2',
                  !c.hideable && 'opacity-60 cursor-not-allowed'
                )}
              >
                <input
                  type="checkbox"
                  checked={visibleColumns.includes(c.id)}
                  disabled={!c.hideable}
                  onChange={() => toggle(c.id)}
                  className="rounded border-border text-accent focus:ring-accent/30"
                />
                {c.label}
              </label>
            ))}
          </div>
          <div className="border-t border-border p-1.5">
            <button
              type="button"
              onClick={resetColumns}
              className="btn-sm w-full justify-center text-xs text-text-dim hover:text-text"
            >
              Reset to defaults
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
