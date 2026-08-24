import { Shield } from 'lucide-react'
import { clearAll, loadFiles, removeFile, setActive, toggleCompare, useStore } from '../../store'
import { formatBytes, formatRelative } from '../../lib/format'
import { cx } from '../../lib/cx'
import { Icon } from '../shared/ui'
import { UploadButton } from '../shared/UploadButton'

export function Header({
  onOpenSecurityAudit,
  onOpenCommandPalette,
  onOpenShortcuts,
}: {
  onOpenSecurityAudit?: () => void
  onOpenCommandPalette?: () => void
  onOpenShortcuts?: () => void
}) {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const compareId = useStore((s) => s.compareId)
  const loading = useStore((s) => s.loading)

  const active = files.find((f) => f.id === activeId)
  const compare = files.find((f) => f.id === compareId)

  return (
    <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-1.5 shrink-0 select-none">
      {/* Brand Header */}
      <div className="flex items-center gap-2 pr-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-accent-dim to-accent text-xs font-bold text-white shadow-sm">
          A
        </span>
        <span className="text-xs font-semibold tracking-tight text-text">Analysor</span>
      </div>

      <UploadButton label={loading ? loading.name : 'Upload HAR'} disabled={!!loading} onSelect={loadFiles} />

      {files.length > 1 && (
        <button
          type="button"
          onClick={clearAll}
          className="btn-sm flex items-center gap-1 hover:border-err/60 hover:text-err text-text-faint"
        >
          <Icon name="trash" className="w-3 h-3" />
          Clear all
        </button>
      )}

      {loading && (
        <span className="flex items-center gap-1.5 text-xs text-accent animate-pulse font-mono">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          {loading.stage === 'reading' ? 'Reading' : 'Parsing'} {loading.name}...
        </span>
      )}

      <div className="mx-1 h-4 w-px bg-border/60" />

      {/* Loaded Files Tabs */}
      {files.length > 0 && (
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5">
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
                  onClick={() => removeFile(f.id)}
                  className="text-text-faint hover:text-err transition-colors"
                  title="Remove file"
                >
                  ×
                </button>
              </span>
            )
          })}
        </div>
      )}

      {/* Tools & Shortcuts Actions */}
      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        {active && onOpenSecurityAudit && (
          <button
            type="button"
            onClick={onOpenSecurityAudit}
            className="btn-sm hover:border-warn/60 hover:text-warn text-text-dim flex items-center gap-1"
            title="Security Audit & Secrets Redactor"
          >
            <Shield className="w-3 h-3 text-warn" /> Redact
          </button>
        )}

        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="btn-sm font-mono text-[10px] text-text-dim flex items-center gap-1 hover:text-text"
            title="Open Command Palette (Cmd+K)"
          >
            <Icon name="search" className="h-3 w-3" />
            <span className="hidden sm:inline">Cmd+K</span>
          </button>
        )}

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="btn-sm h-7 w-7 justify-center p-0 font-bold text-text-dim hover:text-text"
            title="Keyboard Shortcuts (?)"
          >
            ?
          </button>
        )}

        {/* Active Capture Quick Metrics */}
        {active && (
          <div className="hidden lg:flex items-center gap-2 pl-1 font-mono text-[10.5px]">
            {active.har.browser && (
              <span className="text-text-faint">
                {active.har.browser.name} {active.har.browser.version}
              </span>
            )}
            <span className="text-text-dim">
              {formatBytes(active.size)} · {formatRelative(active.har.endTime - active.har.startTime)}
            </span>
            {compare && (
              <span className="text-warn font-semibold">
                Compare: <span className="max-w-[100px] truncate">{compare.name}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
