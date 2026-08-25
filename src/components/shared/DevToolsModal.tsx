import { useEffect, useState, useCallback } from 'react'
import {
  Cpu,
  Database,
  HardDrive,
  Layers,
  RefreshCw,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import {
  getSystemDiagnostics,
  type SystemDiagnostics,
} from '../../lib/diagnostics'
import { clearAllHarFilesFromStorage } from '../../lib/storage'
import { formatBytes } from '../../lib/format'
import { clearAll, useStore } from '../../store'
import { cx } from '../../lib/cx'
import { ConfirmDialog } from './ConfirmDialog'

type DevTab = 'indexeddb' | 'localstorage' | 'worker' | 'store'

export function DevToolsModal() {
  const isDevToolsEnabled = import.meta.env.VITE_ENABLE_DEVTOOLS === 'true'

  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<DevTab>('indexeddb')
  const [diag, setDiag] = useState<SystemDiagnostics | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<null | 'purgeIndexedDb' | 'clearLocalStorage'>(null)

  const storeState = useStore()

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

  const handlePurgeIndexedDb = async () => {
    setConfirmAction('purgeIndexedDb')
  }

  const handleClearLocalStorage = () => {
    setConfirmAction('clearLocalStorage')
  }

  return (
    <>
      {/* Floating Action Button (Bottom-Right) */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full border border-accent/40 bg-surface-2 px-3 py-1.5 text-xs font-semibold text-accent shadow-xl hover:bg-surface-3 hover:border-accent cursor-pointer transition-all animate-fadeIn"
        title="Open Developer Diagnostics Panel (VITE_ENABLE_DEVTOOLS)"
      >
        <Wrench className="h-3.5 w-3.5 text-accent animate-pulse" />
        <span className="font-mono text-[11px] uppercase tracking-wider">Dev Inspector</span>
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
                    <span className="rounded bg-accent/15 border border-accent/30 px-1.5 py-0.2 font-mono text-[10px] text-accent uppercase">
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
              {/* TAB 1: IndexedDB */}
              {activeTab === 'indexeddb' && (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase font-semibold text-text-faint">Database Name</span>
                      <span className="font-mono text-xs font-bold text-accent">{diag?.indexedDb.dbName}</span>
                    </div>
                    <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase font-semibold text-text-faint">Persisted Files</span>
                      <span className="font-mono text-xs font-bold text-text">{diag?.indexedDb.fileCount} file(s)</span>
                    </div>
                    <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase font-semibold text-text-faint">Total Size</span>
                      <span className="font-mono text-xs font-bold text-purple">
                        {formatBytes(diag?.indexedDb.totalBytes ?? 0)}
                      </span>
                    </div>
                  </div>

                  {diag?.indexedDb.estimate.quotaBytes && (
                    <div className="flex flex-col gap-1 rounded border border-border bg-surface-2/40 p-2.5 text-xs">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-text-dim font-medium">Browser Storage Quota</span>
                        <span className="font-mono text-text-faint">
                          {formatBytes(diag.indexedDb.estimate.usageBytes ?? 0)} / {formatBytes(diag.indexedDb.estimate.quotaBytes)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-surface-3 overflow-hidden">
                        <div
                          className="h-full bg-accent transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              ((diag.indexedDb.estimate.usageBytes ?? 0) / (diag.indexedDb.estimate.quotaBytes || 1)) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text">Stored HAR Files in IndexedDB</span>
                    <button
                      type="button"
                      onClick={handlePurgeIndexedDb}
                      className="btn-sm text-err hover:bg-err/10 border-err/30 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3 text-err" /> Purge IndexedDB
                    </button>
                  </div>

                  {!diag?.indexedDb.files.length ? (
                    <div className="rounded border border-border bg-surface-2/30 p-6 text-center text-xs text-text-faint">
                      No HAR files currently saved in IndexedDB.
                    </div>
                  ) : (
                    <div className="rounded border border-border divide-y divide-border/60 overflow-hidden font-mono text-xs">
                      {diag.indexedDb.files.map((f) => (
                        <div key={f.id} className="flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-2 transition-colors">
                          <span className="font-semibold text-text">{f.name}</span>
                          <div className="flex items-center gap-3 text-[11px] text-text-dim">
                            <span>{f.entryCount} entries</span>
                            <span>{formatBytes(f.size)}</span>
                            <span className="text-accent">{f.parseMs}ms parse</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: LocalStorage */}
              {activeTab === 'localstorage' && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-text">LocalStorage Entries</span>
                      <span className="text-xs text-text-faint font-mono">
                        ({diag?.localStorage.itemCount} items, {formatBytes(diag?.localStorage.totalBytes ?? 0)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearLocalStorage}
                      className="btn-sm text-err hover:bg-err/10 border-err/30 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3 text-err" /> Clear LocalStorage
                    </button>
                  </div>

                  {!diag?.localStorage.items.length ? (
                    <div className="rounded border border-border bg-surface-2/30 p-6 text-center text-xs text-text-faint">
                      LocalStorage is currently empty.
                    </div>
                  ) : (
                    <div className="rounded border border-border divide-y divide-border/60 overflow-hidden font-mono text-xs">
                      {diag.localStorage.items.map((item, idx) => (
                        <div key={idx} className="flex flex-col gap-1 p-2.5 bg-surface hover:bg-surface-2 transition-colors">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-accent">{item.key}</span>
                            <span className="text-text-faint">{formatBytes(item.sizeBytes)}</span>
                          </div>
                          <pre className="max-h-20 overflow-x-auto rounded bg-surface-3 p-1.5 text-[10.5px] text-text-dim whitespace-pre-wrap">
                            {item.value}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Worker & RAM */}
              {activeTab === 'worker' && (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase font-semibold text-text-faint">Worker Script</span>
                      <span className="font-mono text-xs font-bold text-accent">{diag?.worker.workerScript}</span>
                    </div>
                    <div className="rounded border border-border bg-surface-2 p-2.5 flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase font-semibold text-text-faint">Worker Status</span>
                      <span className="font-mono text-xs font-bold text-ok">{diag?.worker.status}</span>
                    </div>
                  </div>

                  <div className="rounded border border-border bg-surface-2/40 p-3 flex flex-col gap-2">
                    <span className="text-xs font-semibold text-text">JavaScript RAM Heap Memory</span>
                    {diag?.worker.usedJSHeapSize ? (
                      <div className="flex flex-col gap-1 font-mono text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-text-dim">Used JS Heap</span>
                          <span className="text-accent font-semibold">{formatBytes(diag.worker.usedJSHeapSize)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-text-dim">Total Allocated JS Heap</span>
                          <span className="text-text font-semibold">{formatBytes(diag.worker.totalJSHeapSize ?? 0)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-text-dim">JS Heap Limit</span>
                          <span className="text-text-faint">{formatBytes(diag.worker.jsHeapSizeLimit ?? 0)}</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-text-faint">
                        Memory API is restricted by your browser vendor (`performance.memory` non-standard).
                      </span>
                    )}
                  </div>

                  <div className="rounded border border-border bg-surface-2/40 p-3 flex flex-col gap-1 text-xs">
                    <span className="font-semibold text-text">Environment Diagnostics</span>
                    <span className="font-mono text-[11px] text-text-dim">
                      Viewport Resolution: {window.innerWidth}x{window.innerHeight} px
                    </span>
                    <span className="font-mono text-[11px] text-text-dim truncate" title={navigator.userAgent}>
                      User Agent: {navigator.userAgent}
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 4: Store State */}
              {activeTab === 'store' && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-text">Live Zustand App State</span>
                  <pre className="max-h-[350px] overflow-auto rounded border border-border bg-surface-3 p-3 font-mono text-[11px] text-accent select-text">
                    {JSON.stringify(
                      {
                        fileCount: storeState.files.length,
                        activeId: storeState.activeId,
                        compareId: storeState.compareId,
                        tab: storeState.tab,
                        filter: storeState.filter,
                        sort: storeState.sort,
                        securityNotice: storeState.securityNotice,
                        storageHydrated: storeState.storageHydrated,
                        error: storeState.error,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </div>
              )}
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
            localStorage.clear()
            refreshDiagnostics()
          }
          setConfirmAction(null)
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  )
}
