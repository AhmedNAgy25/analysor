import { useEffect, useState, useCallback } from 'react'
import {
  Cpu,
  Database,
  HardDrive,
  Layers,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react'
import {
  getSystemDiagnostics,
  type SystemDiagnostics,
} from '../lib/diagnostics'
import { clearAllHarFilesFromStorage } from '../lib/storage'
import { clearAll } from '../../../store'
import { cx } from '../../../shared/lib/cx'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { IndexedDbTab } from './devtools/IndexedDbTab'
import { LocalStorageTab } from './devtools/LocalStorageTab'
import { WorkerTab } from './devtools/WorkerTab'
import { StoreTab } from './devtools/StoreTab'

type DevTab = 'indexeddb' | 'localstorage' | 'worker' | 'store'

export function DevToolsModal() {
  const isDevToolsEnabled = import.meta.env.VITE_ENABLE_DEVTOOLS === 'true'

  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<DevTab>('indexeddb')
  const [diag, setDiag] = useState<SystemDiagnostics | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<null | 'purgeIndexedDb' | 'clearLocalStorage'>(null)

  const refreshDiagnostics = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getSystemDiagnostics()
      setDiag(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      refreshDiagnostics()
    }
  }, [isOpen, refreshDiagnostics])

  if (!isDevToolsEnabled) {
    return null
  }

  const handlePurgeIndexedDb = () => setConfirmAction('purgeIndexedDb')
  const handleClearLocalStorage = () => setConfirmAction('clearLocalStorage')

  return (
    <>
      {/* Floating Action Button (Bottom-Right) */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center justify-center gap-1.5 rounded-full border border-accent/40 bg-surface-2 px-3 py-1.5 text-xs font-semibold text-accent shadow-xl hover:bg-surface-3 hover:border-accent cursor-pointer transition-all animate-fadeIn"
        title="Open Developer Diagnostics Panel (VITE_ENABLE_DEVTOOLS)"
      >
        <Wrench className="h-3.5 w-3.5 shrink-0 text-accent animate-pulse" />
        <span className="font-mono text-[11px] uppercase tracking-wider leading-none">Dev Inspector</span>
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-fadeIn"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="flex h-[80vh] w-full max-w-3xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent/15 text-accent font-bold text-xs">
                  <Wrench className="h-4 w-4 text-accent" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-text flex flex-wrap items-center gap-1 sm:gap-2">
                    Developer Diagnostics Panel
                    <span className="inline-flex h-4 shrink-0 items-center justify-center rounded border border-accent/30 bg-accent/15 px-1.5 font-mono text-[10px] font-semibold leading-none tracking-wide text-accent uppercase select-none">
                      Dev Mode
                    </span>
                  </h2>
                  <p className="text-[10.5px] text-text-dim hidden sm:block">
                    Inspect IndexedDB, LocalStorage, Web Worker, and Zustand state without opening dev tools.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={refreshDiagnostics}
                  disabled={loading}
                  className="btn-sm h-7 px-2 text-text-dim hover:text-text cursor-pointer flex items-center gap-1"
                  title="Refresh metrics"
                >
                  <RefreshCw className={cx('h-3.5 w-3.5', loading && 'animate-spin')} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close dialog"
                  title="Close"
                  className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:text-text cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 border-b border-border bg-surface-2/60 px-3 py-1.5 shrink-0 overflow-x-auto scrollbar-hide">
              <button
                type="button"
                onClick={() => setActiveTab('indexeddb')}
                className={cx(
                  'flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                  activeTab === 'indexeddb'
                    ? 'bg-accent/15 text-accent font-semibold border border-accent/30'
                    : 'text-text-dim hover:bg-surface-3 hover:text-text',
                )}
              >
                <Database className="h-3.5 w-3.5" /> IndexedDB ({diag?.indexedDb.fileCount ?? 0})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('localstorage')}
                className={cx(
                  'flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                  activeTab === 'localstorage'
                    ? 'bg-accent/15 text-accent font-semibold border border-accent/30'
                    : 'text-text-dim hover:bg-surface-3 hover:text-text',
                )}
              >
                <HardDrive className="h-3.5 w-3.5" /> LocalStorage ({diag?.localStorage.itemCount ?? 0})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('worker')}
                className={cx(
                  'flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                  activeTab === 'worker'
                    ? 'bg-accent/15 text-accent font-semibold border border-accent/30'
                    : 'text-text-dim hover:bg-surface-3 hover:text-text',
                )}
              >
                <Cpu className="h-3.5 w-3.5" /> Worker &amp; RAM
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('store')}
                className={cx(
                  'flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                  activeTab === 'store'
                    ? 'bg-accent/15 text-accent font-semibold border border-accent/30'
                    : 'text-text-dim hover:bg-surface-3 hover:text-text',
                )}
              >
                <Layers className="h-3.5 w-3.5" /> App State
              </button>

              {diag?.timestamp && (
                <span className="ml-auto font-mono text-[10px] text-text-faint pl-2">
                  Refreshed: {diag.timestamp}
                </span>
              )}
            </div>

            {/* Tab Body Content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {activeTab === 'indexeddb' && <IndexedDbTab diag={diag} onPurge={handlePurgeIndexedDb} />}
              {activeTab === 'localstorage' && <LocalStorageTab diag={diag} onClear={handleClearLocalStorage} />}
              {activeTab === 'worker' && <WorkerTab diag={diag} />}
              {activeTab === 'store' && <StoreTab />}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2.5 shrink-0 text-xs">
              <span className="text-[11px] text-text-faint">
                Env Flag: <code className="font-mono text-accent">VITE_ENABLE_DEVTOOLS=true</code>
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn-sm text-text-dim hover:text-text cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === 'purgeIndexedDb' ? 'Purge IndexedDB' : 'Clear LocalStorage'}
        message={
          confirmAction === 'purgeIndexedDb'
            ? 'Are you sure you want to purge all HAR captures from IndexedDB and memory?'
            : 'Are you sure you want to clear all items from LocalStorage?'
        }
        variant="danger"
        confirmLabel="Confirm"
        onConfirm={async () => {
          if (confirmAction === 'purgeIndexedDb') {
            await clearAllHarFilesFromStorage()
            clearAll()
            await refreshDiagnostics()
          } else if (confirmAction === 'clearLocalStorage') {
            for (let i = localStorage.length - 1; i >= 0; i--) {
              const key = localStorage.key(i)
              if (key && key.startsWith('analysor-')) {
                localStorage.removeItem(key)
              }
            }
            refreshDiagnostics()
          }
          setConfirmAction(null)
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  )
}
