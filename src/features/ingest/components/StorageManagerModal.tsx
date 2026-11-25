import { useState, useEffect, useMemo, useCallback } from 'react'
import { HardDrive, X, Search, Trash2, RefreshCw } from 'lucide-react'
import {
  useStore,
  fetchStorageStats,
  pruneStorage,
  deleteStorageArchive,
  tagStorageArchive,
  loadArchiveFromBackend,
} from '../../../store'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'
import { cx } from '../../../shared/lib/cx'
import { StorageQuotaBar } from './StorageQuotaBar'
import { ArchiveListItem } from './ArchiveListItem'
import { KEEP_NEWEST, StorageDeleteConfirm, type PendingDelete } from './StorageDeleteConfirm'

export function StorageManagerModal({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap(true, onClose)
  const storageStats = useStore((s) => s.storageStats)
  const storageBackend = useStore((s) => s.storageBackend)

  const [query, setQuery] = useState('')
  const [isPruning, setIsPruning] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [activeTagId, setActiveTagId] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const cancelDelete = useCallback(() => setPendingDelete(null), [])

  useEffect(() => {
    void fetchStorageStats()
  }, [])

  const rawArchives = storageStats?.archives
  const archivesCount = rawArchives?.length ?? 0
  const totalBytes = storageStats?.totalBytes ?? 0
  const quotaBytes = storageStats?.quotaBytes ?? 1024 * 1024 * 1024

  const filteredArchives = useMemo(() => {
    const list = rawArchives ?? []
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (a) =>
        a.fileName.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [rawArchives, query])

  const handlePrune = async () => {
    setIsPruning(true)
    try {
      await pruneStorage({ keepCount: KEEP_NEWEST })
    } finally {
      setIsPruning(false)
    }
  }

  const handleDelete = (pending: PendingDelete) => {
    setPendingDelete(null)
    void (pending.kind === 'prune' ? handlePrune() : deleteStorageArchive(pending.item.id))
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await fetchStorageStats()
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleAddTag = async (id: string, currentTags: string[]) => {
    const trimmed = tagInput.trim()
    if (!trimmed) {
      setActiveTagId(null)
      return
    }
    await tagStorageArchive(id, [...currentTags, trimmed])
    setTagInput('')
    setActiveTagId(null)
  }

  const handleRemoveTag = async (id: string, currentTags: string[], tagToRemove: string) => {
    const updated = currentTags.filter((t) => t !== tagToRemove)
    await tagStorageArchive(id, updated)
  }

  const handleOpen = async (id: string) => {
    await loadArchiveFromBackend(id)
    onClose()
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-fadeIn"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-title"
        ref={ref}
      >
        <div
          className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent/15 text-accent">
                <HardDrive className="h-4 w-4" />
              </span>
              <div className="flex flex-col">
                <h2 id="storage-title" className="text-sm font-semibold text-text flex items-center gap-2">
                  Storage Monitor &amp; Archives
                  <span className="rounded bg-surface-3 border border-border px-1.5 py-0.2 font-mono text-[10.5px] text-text-dim">
                    {archivesCount} captures
                  </span>
                </h2>
                <span className="text-[10.5px] text-text-dim">
                  Inspect local cache, prevent disk leaks, and manage stored network captures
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

          {/* Quota & Storage Stats Bar */}
          <StorageQuotaBar
            totalBytes={totalBytes}
            quotaBytes={quotaBytes}
            storageBackend={storageBackend}
          />

          {/* Actions & Filter Toolbar */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-4 py-2 shrink-0">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-faint" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search archives by name or tag..."
                className="field w-full pl-8 h-7 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="btn-sm h-7 gap-1 px-2.5 hover:text-text cursor-pointer"
                title="Refresh Storage Status"
              >
                <RefreshCw className={cx('h-3 w-3', isRefreshing && 'animate-spin')} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setPendingDelete({ kind: 'prune', count: archivesCount - KEEP_NEWEST })}
                disabled={isPruning || archivesCount <= KEEP_NEWEST}
                className="btn-sm h-7 gap-1 px-2.5 hover:border-warn hover:text-warn cursor-pointer disabled:opacity-50"
                title="Keep only the 10 newest archives and remove older captures"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isPruning ? 'Pruning...' : 'Prune (Keep 10)'}</span>
              </button>
            </div>
          </div>

          {/* Archive List */}
          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {filteredArchives.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-text-faint">
                <HardDrive className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-xs">No archives found in storage.</p>
                {query && <p className="text-[11px] text-text-dim mt-1">Try clearing your search query.</p>}
              </div>
            ) : (
              filteredArchives.map((item) => (
                <ArchiveListItem
                  key={item.id}
                  item={item}
                  activeTagId={activeTagId}
                  tagInput={tagInput}
                  onSetActiveTagId={setActiveTagId}
                  onSetTagInput={setTagInput}
                  onAddTag={handleAddTag}
                  onRemoveTag={handleRemoveTag}
                  onOpen={handleOpen}
                  onDelete={() => setPendingDelete({ kind: 'archive', item })}
                />
              ))
            )}
          </div>
        </div>
      </div>
      {/* Outside the dialog, so its clicks do not reach the backdrop */}
      <StorageDeleteConfirm pending={pendingDelete} onConfirm={handleDelete} onCancel={cancelDelete} />
    </>
  )
}
