import { useState, useEffect, useMemo } from 'react'
import { HardDrive, X, Search, Trash2, Tag, Play, RefreshCw, Plus } from 'lucide-react'
import {
  useStore,
  fetchStorageStats,
  pruneStorage,
  deleteStorageArchive,
  tagStorageArchive,
  loadArchiveFromBackend,
} from '../../store'
import { formatBytes } from '../../lib/format'
import { useFocusTrap } from '../../lib/useFocusTrap'
import { cx } from '../../lib/cx'

export function StorageManagerModal({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap(true)
  const storageStats = useStore((s) => s.storageStats)
  const storageBackend = useStore((s) => s.storageBackend)

  const [query, setQuery] = useState('')
  const [isPruning, setIsPruning] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [activeTagId, setActiveTagId] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState('')

  useEffect(() => {
    void fetchStorageStats()
  }, [])

  const rawArchives = storageStats?.archives
  const archivesCount = rawArchives?.length ?? 0
  const totalBytes = storageStats?.totalBytes ?? 0
  const quotaBytes = storageStats?.quotaBytes ?? 1024 * 1024 * 1024
  const usedPct = Math.min(100, (totalBytes / (quotaBytes || 1)) * 100)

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
      await pruneStorage({ keepCount: 10 })
    } finally {
      setIsPruning(false)
    }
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
        <div className="border-b border-border bg-surface px-4 py-3 shrink-0 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-mono">
              <span className="font-semibold text-text">{formatBytes(totalBytes)}</span>
              <span className="text-text-faint">of {formatBytes(quotaBytes)} quota ({usedPct.toFixed(1)}%)</span>
            </div>
            <span className="rounded border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-mono text-text-dim">
              {storageBackend === 'fs' ? '.analysor/archives (Filesystem)' : 'Browser IndexedDB (Fallback)'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface-3 overflow-hidden">
            <div
              className={cx('h-full transition-all duration-300', usedPct > 80 ? 'bg-warn' : 'bg-accent')}
              style={{ width: `${Math.max(1, usedPct)}%` }}
            />
          </div>
        </div>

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
              onClick={handlePrune}
              disabled={isPruning || archivesCount <= 10}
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
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2 transition-colors"
              >
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-text truncate max-w-sm">{item.fileName}</span>
                    <span className="font-mono text-[10px] text-text-faint truncate">{item.id}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[10.5px] text-text-dim mt-0.5">
                    <span>{formatBytes(item.fileSizeBytes)}</span>
                    <span>·</span>
                    <span>{item.entryCount} reqs</span>
                    <span>·</span>
                    <span>{new Date(item.capturedAt).toLocaleDateString()}</span>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded bg-surface-3 border border-border px-1.5 py-0.2 text-[9.5px] font-mono text-text-dim"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(item.id, item.tags, tag)}
                          className="hover:text-err text-text-faint ml-0.5"
                          title="Remove tag"
                        >
                          ×
                        </button>
                      </span>
                    ))}

                    {activeTagId === item.id ? (
                      <span className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleAddTag(item.id, item.tags)
                            if (e.key === 'Escape') setActiveTagId(null)
                          }}
                          placeholder="tag name..."
                          autoFocus
                          className="h-5 rounded border border-accent bg-surface px-1.5 text-[10px] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddTag(item.id, item.tags)}
                          className="text-[10px] text-accent hover:underline"
                        >
                          Save
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTagId(item.id)
                          setTagInput('')
                        }}
                        className="inline-flex items-center gap-0.5 text-[10px] text-text-faint hover:text-accent cursor-pointer"
                      >
                        <Plus className="h-2.5 w-2.5" /> Tag
                      </button>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpen(item.id)}
                    className="btn-sm-accent h-7 gap-1 px-2 text-[11px] font-medium cursor-pointer"
                    title="Load archive into viewer"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteStorageArchive(item.id)}
                    className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:border-err/60 hover:text-err cursor-pointer"
                    title="Delete archive permanently"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
