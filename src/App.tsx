import { useEffect, useState } from 'react'
import { AlertTriangle, Lock } from 'lucide-react'
import {
  Header,
  Tabs,
  DropZone,
  StatusBar,
  CommandPalette,
  KeyboardShortcutsModal,
  TourModal,
  useHashRouter,
  useKeyboardShortcuts,
  useAutoLoadArchive,
} from './features/shell'
import { SummaryView } from './features/summary'
import { RequestsView } from './features/requests'
import { WaterfallView } from './features/waterfall'
import { DiffView } from './features/compare'
import { SecurityAuditModal } from './features/security'
import { StorageManagerModal, DevToolsModal } from './features/ingest'
import { WhatsNewModal, useWhatsNew } from './features/whats-new'
import { ToastContainer, LoadingOverlay, Icon, announce } from './shared'
import { clearError, dismissSecurityNotice, useActiveHar, useStore } from './store/index'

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
  const whatsNew = useWhatsNew()

  // Hydrate persistent HAR files from IndexedDB on initial mount
  useEffect(() => {
    useStore.getState().initStorage()
  }, [])

  // Every store error is a capture that could not be loaded
  useEffect(() => {
    if (error) announce(`Could not load the capture: ${error}`)
  }, [error])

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
        onOpenWhatsNew={whatsNew.open}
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

      {/* Floating Developer Inspector Panel (dev server only, with VITE_ENABLE_DEVTOOLS) */}
      {import.meta.env.DEV && <DevToolsModal />}

      {showCommandPalette && (
        <CommandPalette
          onClose={() => setShowCommandPalette(false)}
          onOpenSecurityAudit={() => setShowSecurityAuditModal(true)}
          onOpenWhatsNew={whatsNew.open}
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

      {whatsNew.releases.length > 0 && (
        <WhatsNewModal releases={whatsNew.releases} onClose={whatsNew.close} />
      )}

      <TourModal />
      <ToastContainer />
      <LoadingOverlay />
    </div>
  )
}

export default App
