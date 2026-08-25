import { Shield, Moon, Sun } from 'lucide-react'
import { useState, useEffect } from 'react'
import { getStoredTheme, cycleTheme, applyTheme, resolveTheme, type Theme } from '../../lib/theme'
import { useStore } from '../../store/index'
import { formatBytes, formatRelative } from '../../lib/format'
import { Icon } from '../shared/ui'

export function HeaderActions({
  onOpenSecurityAudit,
  onOpenCommandPalette,
  onOpenShortcuts,
}: {
  onOpenSecurityAudit?: () => void
  onOpenCommandPalette?: () => void
  onOpenShortcuts?: () => void
}) {
  const [themeMode, setThemeMode] = useState<Theme>('system')
  
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const compareId = useStore((s) => s.compareId)
  
  const active = files.find((f) => f.id === activeId)
  const compare = files.find((f) => f.id === compareId)

  useEffect(() => {
    setThemeMode(getStoredTheme())
  }, [])

  const resolvedTheme = resolveTheme(themeMode)

  return (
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
  )
}
