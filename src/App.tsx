import { useEffect, useState } from 'react'
import { AlertTriangle, Lock } from 'lucide-react'
import { Header } from './components/shell/Header'
import { Tabs } from './components/shell/Tabs'
import { DropZone } from './components/shell/DropZone'
import { StatusBar } from './components/shell/StatusBar'
import { SummaryView } from './components/pages/summary/SummaryView'
import { RequestsView } from './components/pages/requests/RequestsView'
import { WaterfallView } from './components/pages/waterfall/WaterfallView'
import { DiffView } from './components/pages/diff/DiffView'
import { CommandPalette } from './components/shared/CommandPalette'
import { KeyboardShortcutsModal } from './components/shared/KeyboardShortcutsModal'
import { SecurityAuditModal } from './components/shared/SecurityAuditModal'
import { DevToolsModal } from './components/shared/DevToolsModal'
import { ToastContainer } from './components/shared/Toast'
import { LoadingOverlay } from './components/shared/LoadingOverlay'
import { TourModal } from './components/shared/TourModal'
import { clearError, dismissSecurityNotice, setCursor, setTab, useActiveHar, useStore, tabFromHash, hashFromTab } from './store'
import { Icon } from './components/shared/ui'

function focusSearch() {
  requestAnimationFrame(() => {
    ;(document.getElementById('request-search') as HTMLInputElement | null)?.focus()
  })
}

function App() {
  const files = useStore((s) => s.files)
  const tab = useStore((s) => s.tab)
  const error = useStore((s) => s.error)
  const securityNotice = useStore((s) => s.securityNotice)
  const activeHar = useActiveHar()

  const [showCommandPalette, setShowCommandPalette] = useState(false)
  const [showShortcutsModal, setShowShortcutsModal] = useState(false)
  const [showSecurityAuditModal, setShowSecurityAuditModal] = useState(false)

  // Hydrate persistent HAR files from IndexedDB on initial mount
  useEffect(() => {
    useStore.getState().initStorage()
  }, [])

  // Hash routing: sync hash → tab on mount and hashchange
  useEffect(() => {
    const syncFromHash = () => {
      const t = tabFromHash()
      if (t && t !== useStore.getState().tab) setTab(t)
    }
    syncFromHash() // initial load
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  // Hash routing: sync tab → hash on tab change
  useEffect(() => {
    const newHash = hashFromTab(tab)
    if (location.hash !== newHash) {
      history.replaceState(null, '', newHash)
    }
  }, [tab])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K -> Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowCommandPalette((v) => !v)
        return
      }

      // Cmd+F or Ctrl+F -> Search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setTab('requests')
        focusSearch()
        return
      }

      const tag = (document.activeElement as HTMLElement | null)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if (typing) return

      if (e.key === '?') {
        e.preventDefault()
        setShowShortcutsModal((v) => !v)
        return
      }

      if (e.key === '/') {
        e.preventDefault()
        setTab('requests')
        focusSearch()
        return
      }

      if (e.key === '1') setTab('summary')
      if (e.key === '2') setTab('requests')
      if (e.key === '3') setTab('waterfall')
      if (e.key === '4') setTab('diff')

      if (tab === 'requests' && activeHar) {
        const state = useStore.getState()
        const maxIndex = activeHar.har.entries.length - 1
        const current = state.cursor ?? 0
        if (e.key === 'j' || e.key === 'ArrowDown') {
          e.preventDefault()
          const next = Math.min(maxIndex, current + 1)
          setCursor(next)
        } else if (e.key === 'k' || e.key === 'ArrowUp') {
          e.preventDefault()
          const prev = Math.max(0, current - 1)
          setCursor(prev)
        }
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeHar, tab])

  return (
    <div className="flex h-full flex-col overflow-hidden" role="application" aria-label="Analysor HAR Viewer">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:bg-accent focus:text-white focus:px-4 focus:py-2 focus:rounded"
      >
        Skip to main content
      </a>
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only" id="announcements"></div>
      <Header
        onOpenSecurityAudit={() => setShowSecurityAuditModal(true)}
        onOpenCommandPalette={() => setShowCommandPalette(true)}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
      />
      <Tabs />

      {/* Automatic Security Upload Warning Toast / Banner */}
      {securityNotice && (
        <div className="flex shrink-0 items-center justify-between border-b border-warn/40 bg-warn/15 px-3 py-1.5 text-xs text-text animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-warn/20 text-warn font-bold text-xs">
              <AlertTriangle className="h-3.5 w-3.5 text-warn" />
            </span>
            <span>
              <strong className="text-warn">{securityNotice.totalFindings} Sensitive Credentials</strong> detected in{' '}
              <code className="font-mono text-text font-semibold">{securityNotice.fileName}</code>.
              Sanitize before sharing or exporting!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowSecurityAuditModal(true)
                dismissSecurityNotice()
              }}
              className="btn-sm-accent h-6 px-2.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Lock className="h-3 w-3" /> Sanitize & Redact Now
            </button>
            <button
              type="button"
              onClick={dismissSecurityNotice}
              className="btn-sm h-6 px-2 text-[11px] text-text-faint hover:text-text cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex shrink-0 items-center gap-2 border-b border-err/40 bg-err/10 px-2 py-1 text-[11px] text-err">
          <Icon name="info" className="h-3.5 w-3.5" />
          <span className="min-w-0 flex-1 truncate">{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="rounded border border-err/40 px-1.5 py-px text-[10.5px] hover:bg-err/10"
          >
            Dismiss
          </button>
        </div>
      )}

      <main id="main-content" className="min-h-0 flex-1" role="main" aria-label="Content area">
        {files.length === 0 ? (
          <DropZone />
        ) : tab === 'summary' ? (
          <SummaryView />
        ) : tab === 'requests' ? (
          <RequestsView />
        ) : tab === 'waterfall' ? (
          <WaterfallView />
        ) : (
          <DiffView />
        )}
      </main>
      <StatusBar />

      {/* Floating Developer Inspector Panel (Controlled via VITE_ENABLE_DEVTOOLS env flag) */}
      <DevToolsModal />

      {showCommandPalette && (
        <CommandPalette
          onClose={() => setShowCommandPalette(false)}
          onOpenSecurityAudit={() => setShowSecurityAuditModal(true)}
        />
      )}

      {showShortcutsModal && (
        <KeyboardShortcutsModal onClose={() => setShowShortcutsModal(false)} />
      )}

      {showSecurityAuditModal && activeHar && (
        <SecurityAuditModal
          activeFile={activeHar}
          onClose={() => setShowSecurityAuditModal(false)}
        />
      )}

      <TourModal />
      <ToastContainer />
      <LoadingOverlay />
    </div>
  )
}

export default App
