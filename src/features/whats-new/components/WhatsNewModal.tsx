import { Sparkles, X } from 'lucide-react'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'
import type { Release } from '../lib/releaseNotes'
import { ReleaseNotes } from './ReleaseNotes'

export function WhatsNewModal({ releases, onClose }: { releases: Release[]; onClose: () => void }) {
  const ref = useFocusTrap(true, onClose)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-title"
      ref={ref}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-accent/15 text-accent">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <h2 id="whats-new-title" className="text-sm font-semibold text-text">What's New</h2>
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

        {/* Focusable, so the list scrolls with the keyboard */}
        <div
          className="flex-1 min-h-0 overflow-y-auto divide-y divide-border"
          tabIndex={0}
          role="region"
          aria-label="Release notes"
        >
          {releases.map((release) => (
            <ReleaseNotes key={release.version} release={release} />
          ))}
        </div>

        <div className="flex justify-end border-t border-border bg-surface-2 px-4 py-2.5 shrink-0">
          <button type="button" onClick={onClose} className="btn-sm-accent h-8 px-4 font-semibold cursor-pointer">
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
