import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Download, HardDrive, Sparkles, Zap } from 'lucide-react'

interface RedactionOptionsProps {
  audit: { totalFindings: number }
  isProcessing: boolean
  onClose: () => void
  onRedactInPlace: () => void
  onRedactAndDownload: () => void
  onDownloadOnly: () => void
}

export function RedactionOptions({
  audit,
  isProcessing,
  onClose,
  onRedactInPlace,
  onRedactAndDownload,
  onDownloadOnly,
}: RedactionOptionsProps) {
  const [showPopover, setShowPopover] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setShowPopover(false)
      }
    }
    if (showPopover) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showPopover])

  const handleInPlace = () => {
    setShowPopover(false)
    onRedactInPlace()
  }

  const handleAndDownload = () => {
    setShowPopover(false)
    onRedactAndDownload()
  }

  const handleOnlyDownload = () => {
    setShowPopover(false)
    onDownloadOnly()
  }

  return (
    <div className="relative flex flex-col sm:flex-row sm:items-center justify-between border-t border-border bg-surface px-4 py-3 shrink-0 gap-3 sm:gap-2">
      <span className="text-[11px] text-text-faint w-full sm:w-auto text-center sm:text-left mb-1 sm:mb-0">
        Redacting replaces sensitive credentials with <code className="text-text-dim">[REDACTED]</code>.
      </span>

      <div className="flex items-center gap-2 relative w-full sm:w-auto justify-between sm:justify-start">
        <button type="button" onClick={onClose} className="btn-sm text-text-dim cursor-pointer">
          Close
        </button>

        {audit.totalFindings > 0 ? (
          <div className="relative inline-flex items-center" ref={popoverRef}>
            {/* Primary Button: Redact In-Place */}
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleInPlace}
              className="btn-sm-accent h-7 rounded-r-none border-r-0 px-3 text-xs font-semibold cursor-pointer shadow-sm flex items-center gap-1.5 hover:brightness-110"
              title="Redact in-place and update the stored copy"
            >
              <Zap className="h-3.5 w-3.5 text-accent" />
              {isProcessing ? 'Redacting…' : 'Redact In-Place (Session)'}
            </button>

            {/* Popover Toggle Button */}
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setShowPopover((v) => !v)}
              className="btn-sm-accent h-7 rounded-l-none px-1.5 text-xs font-semibold cursor-pointer shadow-sm flex items-center justify-center hover:brightness-110 border-l border-accent/30"
              title="Redaction options"
            >
              <ChevronDown className="h-3.5 w-3.5 text-accent" />
            </button>

            {/* Action Choices Popover */}
            {showPopover && (
              <div className="absolute right-0 bottom-full mb-2 w-72 rounded-xl border border-border bg-surface shadow-2xl overflow-hidden z-50 animate-fadeIn select-none">
                <div className="bg-surface-2 px-3 py-1.5 text-[10.5px] font-semibold text-text-faint uppercase tracking-wider border-b border-border">
                  Choose Redaction Target
                </div>
                <div className="p-1 flex flex-col gap-1">
                  {/* Option 1: In-Place Session & Stored Copy */}
                  <button
                    type="button"
                    onClick={handleInPlace}
                    className="flex flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-surface-2 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                      <HardDrive className="h-3.5 w-3.5 text-accent" />
                      <span>Redact in Memory &amp; Stored Copy</span>
                    </div>
                    <span className="text-[10.5px] text-text-dim leading-snug">
                      Updates the active session and its stored copy (server archive or local database) in-place.
                    </span>
                  </button>

                  {/* Option 2: In-Place + Download File */}
                  <button
                    type="button"
                    onClick={handleAndDownload}
                    className="flex flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-surface-2 cursor-pointer transition-colors border-t border-border/40"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-text">
                      <Sparkles className="h-3.5 w-3.5 text-warn" />
                      <span>Redact In-Place &amp; Download File</span>
                    </div>
                    <span className="text-[10.5px] text-text-dim leading-snug">
                      Updates your session in-place and saves sanitized <code className="text-text">.sanitized.har</code>.
                    </span>
                  </button>

                  {/* Option 3: Download Only */}
                  <button
                    type="button"
                    onClick={handleOnlyDownload}
                    className="flex flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-surface-2 cursor-pointer transition-colors border-t border-border/40"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-text-dim">
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Sanitized Copy Only</span>
                    </div>
                    <span className="text-[10.5px] text-text-faint leading-snug">
                      Exports a clean file without modifying the current session.
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={handleOnlyDownload}
            disabled={isProcessing}
            className="btn-sm h-7 px-3 text-xs font-medium cursor-pointer shadow-sm flex items-center gap-1.5 text-text-dim hover:text-text"
          >
            <Download className="h-3.5 w-3.5" /> Download Clean HAR
          </button>
        )}
      </div>
    </div>
  )
}
