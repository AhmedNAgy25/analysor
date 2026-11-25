import { useStore, completeTour } from '../../../store'
import { X, Sparkles } from 'lucide-react'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'

export function TourModal() {
  const show = useStore(s => !s.tourCompleted)
  const ref = useFocusTrap(show, completeTour)
  
  if (!show) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-fadeIn"
      onClick={completeTour}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      ref={ref}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-accent/15 text-accent">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <h2 id="tour-title" className="text-sm font-semibold text-text">Welcome to Analysor</h2>
          </div>
          <button
            type="button"
            onClick={completeTour}
            aria-label="Close dialog"
            title="Close"
            className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
      <div className="space-y-4 text-sm text-text-dim">
        <p>
          Analysor is an offline-first HAR viewer designed for speed and privacy.
        </p>
        <div className="space-y-2">
           <h4 className="font-semibold text-text">Key Features:</h4>
           <ul className="list-disc pl-4 space-y-1">
             <li><strong>Privacy First:</strong> Your files never leave your device. All processing happens locally in your browser.</li>
             <li><strong>High Performance:</strong> Easily view large HAR files with our virtualized request grid.</li>
             <li><strong>Security Audits:</strong> Automatically scans for leaked secrets and authorization tokens in your requests.</li>
             <li><strong>Compare Mode:</strong> View differences between two HAR files in a dedicated diff view.</li>
           </ul>
        </div>
        <div className="flex justify-end pt-4">
          <button
            onClick={completeTour}
            className="btn-sm-accent h-8 px-4 font-semibold"
          >
            Get Started
          </button>
        </div>
      </div>
        </div>
      </div>
    </div>
  )
}
