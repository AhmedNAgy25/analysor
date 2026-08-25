import { Shield, Moon, Sun } from 'lucide-react'
import { useState, useEffect } from 'react'
import { getStoredTheme, cycleTheme, applyTheme, resolveTheme, type Theme } from '../../lib/theme'
import { clearAll, loadFiles, removeFile, setActive, toggleCompare, useStore } from '../../store'
import { formatBytes, formatRelative } from '../../lib/format'
import { cx } from '../../lib/cx'
import { Icon } from '../shared/ui'
import { UploadButton } from '../shared/UploadButton'
import { ConfirmDialog } from '../shared/ConfirmDialog'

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

  const [themeMode, setThemeMode] = useState<Theme>('system')
  const [confirmAction, setConfirmAction] = useState<null | 'removeFile' | 'clearAll'>(null)
  const [pendingFileId, setPendingFileId] = useState<string | null>(null)

  useEffect(() => {
    setThemeMode(getStoredTheme())
  }, [])

  const resolvedTheme = resolveTheme(themeMode)

  const active = files.find((f) => f.id === activeId)
  const compare = files.find((f) => f.id === compareId)

  return (
    <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-1.5 shrink-0 select-none">
      {/* Brand Header */}
      <div className="flex items-center gap-2 pr-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-accent-dim to-accent text-xs font-bold text-white shadow-sm">
          A
        </span>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight text-text">Analysor</span>
      </div>

      <UploadButton label={loading ? loading.name : 'Upload HAR'} disabled={!!loading} onSelect={loadFiles} />

      {files.length > 1 && (
        <button
          type="button"
          onClick={() => setConfirmAction('clearAll')}
          className="btn-sm touch-target flex items-center gap-1 hover:border-err/60 hover:text-err text-text-faint"
        >
          <Icon name="trash" className="w-3 h-3" />
          Clear all
        </button>
      )}



      <div className="mx-1 h-4 w-px bg-border/60" />

      {/* Loaded Files Tabs */}
      {files.length > 0 && (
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
                    setPendingFileId(f.id)
                    setConfirmAction('removeFile')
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

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={() => {
            const next = cycleTheme(themeMode)
            setThemeMode(next)
            applyTheme(next)
          }}
          className="btn-sm h-7 w-7 justify-center p-0 text-text-dim hover:text-text"
          title={`Theme: ${themeMode} (click to change)`}
        >
          {resolvedTheme === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>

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

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === 'clearAll' ? 'Clear all files' : 'Remove file'}
        message={
          confirmAction === 'clearAll'
            ? 'Are you sure you want to remove all files? This will clear them from memory and storage.'
            : 'Are you sure you want to remove this file? It will be deleted from memory and storage.'
        }
        variant="danger"
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmAction === 'clearAll') {
            clearAll()
          } else if (confirmAction === 'removeFile' && pendingFileId) {
            removeFile(pendingFileId)
          }
          setConfirmAction(null)
          setPendingFileId(null)
        }}
        onCancel={() => {
          setConfirmAction(null)
          setPendingFileId(null)
        }}
      />
    </header>
  )
}
