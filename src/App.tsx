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
import { StorageManagerModal } from './components/shared/StorageManagerModal'
import { DevToolsModal } from './components/shared/DevToolsModal'
import { ToastContainer } from './components/shared/Toast'
import { LoadingOverlay } from './components/shared/LoadingOverlay'
import { TourModal } from './components/shared/TourModal'
import { clearError, dismissSecurityNotice, useActiveHar, useStore } from './store/index'
import { Icon } from './components/shared/ui'
import { useHashRouter } from './hooks/useHashRouter'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useAutoLoadArchive } from './hooks/useAutoLoad'

function App() {
  const files = useStore((s) => s.files)
  const tab = useStore((s) => s.tab)
  const error = useStore((s) => s.error)
  const securityNotice = useStore((s) => s.securityNotice)
  const activeHar = useActiveHar()

  const [showCommandPalette, setShowCommandPalette] = useState(false)
  const [showShortcutsModal, setShowShortcutsModal] = useState(false)
  const [showSecurityAuditModal, setShowSecurityAuditModal] = useState(false)
  const [showStorageModal, setShowStorageModal] = useState(false)

  // Hydrate persistent HAR files from IndexedDB on initial mount
  useEffect(() => {
    useStore.getState().initStorage()
  }, [])

  useHashRouter()
  useAutoLoadArchive()
  useKeyboardShortcuts({
    onOpenCommandPalette: () => setShowCommandPalette(true),
    onOpenShortcutsModal: () => setShowShortcutsModal(true),
  })

  return (
    <div className="flex h-full flex-col overflow-hidden" aria-label="Analysor HAR Viewer">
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
        onOpenStorageManager={() => setShowStorageModal(true)}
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

      {showStorageModal && (
        <StorageManagerModal onClose={() => setShowStorageModal(false)} />
      )}

      <TourModal />
      <ToastContainer />
      <LoadingOverlay />
    </div>
  )
}

export default App
