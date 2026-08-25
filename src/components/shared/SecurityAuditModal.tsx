import { useMemo, useState, useRef, useEffect } from 'react'
import {
  ShieldAlert,
  ChevronDown,
  Download,
  HardDrive,
  Sparkles,
  X,
  Check,
  CheckCircle2,
  Zap,
} from 'lucide-react'
import { sanitizeFile, type HarFile } from '../../store'
import { scanHarForSecrets } from '../../lib/security'
import { cx } from '../../lib/cx'
import { useFocusTrap } from '../../lib/useFocusTrap'

export function SecurityAuditModal({
  activeFile,
  onClose,
}: {
  activeFile: HarFile
  onClose: () => void
}) {
  const [showPopover, setShowPopover] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const ref = useFocusTrap(true)

  const audit = useMemo(
    () => scanHarForSecrets(activeFile.har.entries),
    [activeFile.har.entries],
  )

  // Close popover when clicking outside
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

  const handleRedactInPlace = async () => {
    setIsProcessing(true)
    setShowPopover(false)
    try {
      await sanitizeFile(activeFile.id, { inPlace: true, download: false })
      setSuccessMessage('Capture sanitized in memory and IndexedDB!')
      setTimeout(() => setSuccessMessage(null), 4000)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleRedactAndDownload = async () => {
    setIsProcessing(true)
    setShowPopover(false)
    try {
      await sanitizeFile(activeFile.id, { inPlace: true, download: true })
      setSuccessMessage('Capture sanitized in session and downloaded!')
      setTimeout(() => setSuccessMessage(null), 4000)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownloadOnly = async () => {
    setIsProcessing(true)
    setShowPopover(false)
    try {
      await sanitizeFile(activeFile.id, { inPlace: false, download: true })
      setSuccessMessage('Sanitized .har file downloaded!')
      setTimeout(() => setSuccessMessage(null), 4000)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-title"
      ref={ref}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span
              className={cx(
                'flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold',
                audit.totalFindings > 0 ? 'bg-warn/15 text-warn' : 'bg-ok/15 text-ok',
              )}
            >
              {audit.totalFindings > 0 ? (
                <ShieldAlert className="h-4 w-4 text-warn" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-ok" />
              )}
            </span>
            <div className="flex flex-col">
              <h2 id="security-title" className="text-sm font-semibold text-text flex items-center gap-2">
                Security &amp; Privacy Audit
                {audit.totalFindings === 0 && (
                  <span className="rounded bg-ok/15 border border-ok/30 px-1.5 py-0.2 font-mono text-[10px] text-ok">
                    Clean
                  </span>
                )}
              </h2>
              <span className="text-[10.5px] text-text-dim">
                Scan for credentials, cookies, and sensitive API keys in{' '}
                <span className="font-mono text-text">{activeFile.name}</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Audit Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-border bg-surface-2/40 p-3 shrink-0">
          <div className="flex flex-col gap-0.5 rounded border border-border bg-surface p-2">
            <span className="text-[9.5px] uppercase font-semibold text-text-faint">Auth Headers</span>
            <span className="font-mono text-base font-bold text-warn">{audit.authHeadersCount}</span>
          </div>

          <div className="flex flex-col gap-0.5 rounded border border-border bg-surface p-2">
            <span className="text-[9.5px] uppercase font-semibold text-text-faint">Cookies</span>
            <span className="font-mono text-base font-bold text-purple">{audit.cookiesCount}</span>
          </div>

          <div className="flex flex-col gap-0.5 rounded border border-border bg-surface p-2">
            <span className="text-[9.5px] uppercase font-semibold text-text-faint">Query Tokens</span>
            <span className="font-mono text-base font-bold text-accent">{audit.queryTokensCount}</span>
          </div>

          <div className="flex flex-col gap-0.5 rounded border border-border bg-surface p-2">
            <span className="text-[9.5px] uppercase font-semibold text-text-faint">Body Secrets</span>
            <span className="font-mono text-base font-bold text-err">{audit.bodySecretsCount}</span>
          </div>
        </div>

        {/* In-Place Success Banner */}
        {successMessage && (
          <div className="flex items-center gap-2 border-b border-ok/40 bg-ok/15 px-4 py-2 text-xs text-ok animate-fadeIn shrink-0">
            <Check className="h-4 w-4 text-ok shrink-0" />
            <span className="font-semibold">{successMessage}</span>
          </div>
        )}

        {/* Findings Table */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          {audit.totalFindings === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
              <span className="flex items-center gap-1.5 text-ok font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4 text-ok" /> No sensitive credentials detected
              </span>
              <p className="text-xs text-text-dim max-w-sm">
                This HAR capture is sanitized and clean of authorization headers, tokens, and passwords.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-text-faint uppercase tracking-wider mb-1">
                Detected Secrets ({audit.totalFindings})
              </span>
              <div className="flex flex-col rounded border border-border divide-y divide-border/60 overflow-hidden">
                {audit.findings.slice(0, 100).map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 px-2.5 py-1.5 text-xs bg-surface hover:bg-surface-2 transition-colors"
                  >
                    <span className="shrink-0 rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] text-text-dim border border-border">
                      {f.location}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-accent shrink-0">
                      {f.name}
                    </span>
                    <span className="font-mono text-[10.5px] text-text-faint shrink-0 max-w-[140px] truncate">
                      {f.valueSnippet}
                    </span>
                    <span className="ml-auto font-mono text-[10.5px] text-text-dim truncate max-w-[200px]" dir="ltr">
                      {f.url}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions & In-Place Redaction Options */}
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
                  onClick={handleRedactInPlace}
                  className="btn-sm-accent h-7 rounded-r-none border-r-0 px-3 text-xs font-semibold cursor-pointer shadow-sm flex items-center gap-1.5 hover:brightness-110"
                  title="Redact in-memory and update IndexedDB in-place"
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
                      {/* Option 1: In-Place Session & IndexedDB */}
                      <button
                        type="button"
                        onClick={handleRedactInPlace}
                        className="flex flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-surface-2 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                          <HardDrive className="h-3.5 w-3.5 text-accent" />
                          <span>Redact in Memory &amp; IndexedDB</span>
                        </div>
                        <span className="text-[10.5px] text-text-dim leading-snug">
                          Updates active session &amp; local database in-place without needing to re-upload.
                        </span>
                      </button>

                      {/* Option 2: In-Place + Download File */}
                      <button
                        type="button"
                        onClick={handleRedactAndDownload}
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
                        onClick={handleDownloadOnly}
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
                onClick={handleDownloadOnly}
                disabled={isProcessing}
                className="btn-sm h-7 px-3 text-xs font-medium cursor-pointer shadow-sm flex items-center gap-1.5 text-text-dim hover:text-text"
              >
                <Download className="h-3.5 w-3.5" /> Download Clean HAR
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
