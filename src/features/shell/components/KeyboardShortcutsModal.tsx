import { X } from 'lucide-react'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'

const SHORTCUTS = [
  { key: 'Cmd + K / Ctrl + K', label: 'Open Command Palette' },
  { key: '?', label: 'Toggle Keyboard Shortcuts' },
  { key: 'J / ↓', label: 'Navigate to next request row' },
  { key: 'K / ↑', label: 'Navigate to previous request row' },
  { key: '/', label: 'Focus main search bar' },
  { key: '1', label: 'Switch to Summary tab' },
  { key: '2', label: 'Switch to Requests tab' },
  { key: '3', label: 'Switch to Waterfall tab' },
  { key: '4', label: 'Switch to Diff tab' },
  { key: 'Esc', label: 'Close active popover / modal / details' },
]

export function KeyboardShortcutsModal({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap(true, onClose)
  
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      ref={ref}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-accent/15 text-accent font-bold text-xs">
              ?
            </span>
            <h2 id="shortcuts-title" className="text-sm font-semibold text-text">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            title="Close"
            className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-border/40 p-3 overflow-y-auto">
          {SHORTCUTS.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-2 text-xs">
              <span className="text-text-dim">{s.label}</span>
              <span className="rounded bg-surface-2 border border-border px-2 py-0.5 font-mono text-[10.5px] font-semibold text-accent">
                {s.key}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-border bg-surface-2 px-4 py-2.5 text-center text-[11px] text-text-faint">
          Press <code className="text-text font-mono font-semibold">Esc</code> to close this cheat sheet
        </div>
      </div>
    </div>
  )
}
