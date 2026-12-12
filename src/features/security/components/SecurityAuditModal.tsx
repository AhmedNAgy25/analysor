import { useMemo, useState } from 'react'
import { ShieldAlert, X, Check, CheckCircle2 } from 'lucide-react'
import { sanitizeFile, type HarFile } from '../../../store'
import { scanHarForSecrets } from '../lib'
import { cx } from '../../../shared/lib/cx'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'
import { FindingsList } from './FindingsList'
import { RedactionOptions } from './RedactionOptions'

export function SecurityAuditModal({
  activeFile,
  onClose,
}: {
  activeFile: HarFile
  onClose: () => void
}) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const ref = useFocusTrap(true, onClose)

  const audit = useMemo(
    () => scanHarForSecrets(activeFile.har.entries),
    [activeFile.har.entries],
  )

  const reportOutcome = (stored: boolean, backend: 'fs' | 'idb', downloaded: boolean) => {
    if (stored) {
      const where = backend === 'fs' ? 'session and the stored archive' : 'memory and IndexedDB'
      setSuccessMessage(`Capture sanitized in ${where}${downloaded ? ' and downloaded' : ''}!`)
    } else {
      setErrorMessage(
        'Sanitized in this session only — the stored archive on the server was NOT updated. Download a sanitized copy to keep a clean file.',
      )
    }
    setTimeout(() => {
      setSuccessMessage(null)
      setErrorMessage(null)
    }, 6000)
  }

  const handleRedactInPlace = async () => {
    setIsProcessing(true)
    try {
      const outcome = await sanitizeFile(activeFile.id, { inPlace: true, download: false })
      reportOutcome(outcome.stored, outcome.backend, false)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleRedactAndDownload = async () => {
    setIsProcessing(true)
    try {
      const outcome = await sanitizeFile(activeFile.id, { inPlace: true, download: true })
      reportOutcome(outcome.stored, outcome.backend, true)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownloadOnly = async () => {
    setIsProcessing(true)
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
            aria-label="Close dialog"
            title="Close"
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

        {/* Stored-Copy Failure Banner */}
        {errorMessage && (
          <div className="flex items-center gap-2 border-b border-err/40 bg-err/15 px-4 py-2 text-xs text-err animate-fadeIn shrink-0">
            <ShieldAlert className="h-4 w-4 text-err shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Findings Table */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          <FindingsList audit={audit} />
        </div>

        {/* Footer Actions & In-Place Redaction Options */}
        <RedactionOptions
          audit={audit}
          isProcessing={isProcessing}
          onClose={onClose}
          onRedactInPlace={handleRedactInPlace}
          onRedactAndDownload={handleRedactAndDownload}
          onDownloadOnly={handleDownloadOnly}
        />
      </div>
    </div>
  )
}
