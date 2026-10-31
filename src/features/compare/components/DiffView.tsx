import { useMemo, useState } from 'react'
import { diffHars, diffRowKey } from '../lib/diff'
import { loadFiles, selectEntryInFile, setActive, setCompare, useStore } from '../../../store'
import { Empty, Icon } from '../../../shared/ui/ui'
import { UploadButton } from '../../ingest/components/UploadButton'
import { Select } from '../../../shared/ui/Select'
import { DiffRow } from './DiffRow'
import { DiffStatCards } from './DiffStatCards'
import { DiffFilterBar } from './DiffFilterBar'

const SECTION_MAX = 300

export function DiffView() {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const compareId = useStore((s) => s.compareId)

  const [kindFilter, setKindFilter] = useState<'all' | 'changed' | 'added' | 'removed'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const active = useMemo(() => files.find((f) => f.id === activeId) ?? null, [files, activeId])

  const effectiveCompareId = useMemo(() => {
    if (compareId && files.some((f) => f.id === compareId && f.id !== activeId)) {
      return compareId
    }
    const other = files.find((f) => f.id !== activeId)
    return other ? other.id : null
  }, [files, activeId, compareId])

  const compare = useMemo(() => files.find((f) => f.id === effectiveCompareId) ?? null, [files, effectiveCompareId])

  const fileOptions = useMemo(
    () => files.map((f) => ({ value: f.id, label: f.name })),
    [files],
  )

  const diff = useMemo(() => {
    if (!active || !compare || compare.id === active.id) return null
    return diffHars(active.har.entries, compare.har.entries)
  }, [active, compare])

  if (!active || files.length === 0) {
    return (
      <Empty message="Load at least 2 HAR files to compare differences">
        <UploadButton label="Browse HAR Files" onSelect={loadFiles} className="btn-sm-accent h-8 px-3" />
      </Empty>
    )
  }

  if (files.length === 1 || !compare) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-8 max-w-md w-full shadow-lg">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 border border-border">
            <Icon name="diff" className="h-6 w-6 text-accent" />
          </div>
          <h3 className="text-sm font-semibold text-text">Compare Needs a Second Capture</h3>
          <p className="text-xs text-text-dim leading-relaxed">
            Currently displaying <span className="font-mono text-text font-medium">{active.name}</span>. Add one more HAR file to see side-by-side metric diffs, added/removed requests, and latency shifts.
          </p>
          <UploadButton
            label="Upload Second HAR File"
            onSelect={loadFiles}
            className="btn-sm-accent h-8 px-4 text-xs font-semibold shadow-md mt-1 cursor-pointer"
          />
        </div>
      </div>
    )
  }

  const { added, removed, changed } = diff ?? { added: [], removed: [], changed: [] }

  const filteredAdded = added.filter(
    (d) => !searchQuery || d.key.toLowerCase().includes(searchQuery.toLowerCase()),
  )
  const filteredRemoved = removed.filter(
    (d) => !searchQuery || d.key.toLowerCase().includes(searchQuery.toLowerCase()),
  )
  const filteredChanged = changed.filter(
    (d) => !searchQuery || d.key.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const totalDiffCount = added.length + removed.length + changed.length
  const totalFilteredCount = filteredAdded.length + filteredRemoved.length + filteredChanged.length

  return (
    <div role="tabpanel" id="tabpanel-diff" aria-labelledby="tab-diff" className="flex h-full flex-col overflow-hidden bg-bg animate-fadeIn">
      {/* Top Capture Selection Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-border bg-surface px-3 py-2 shrink-0">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <span className="text-[11px] font-medium text-text-faint w-16 sm:w-auto">Base:</span>
          <Select
            value={active.id}
            onChange={(id) => setActive(id)}
            options={fileOptions}
            placeholder="Select Base File"
            className="flex-1 sm:flex-none sm:w-[180px]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            if (compare) {
              setActive(compare.id)
              setCompare(active.id)
            }
          }}
          className="btn-sm hidden sm:flex h-7 w-7 items-center justify-center p-0 text-text-dim hover:text-text"
          title="Swap Base and Compare capture"
        >
          ⇄
        </button>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <span className="text-[11px] font-medium text-text-faint w-16 sm:w-auto">Compare:</span>
          <Select
            value={compare.id}
            onChange={(id) => setCompare(id)}
            options={fileOptions}
            placeholder="Select Compare File"
            className="flex-1 sm:flex-none sm:w-[180px]"
          />
        </div>

        <UploadButton label="Add File" onSelect={loadFiles} className="btn-sm h-7 ml-auto" />
      </div>

      {/* Diff Stat Summary Cards */}
      <DiffStatCards
        activeStats={active.stats}
        compareStats={compare.stats}
        totalDiffCount={totalDiffCount}
        changedCount={changed.length}
        addedCount={added.length}
        removedCount={removed.length}
      />

      {/* Diff Filter Bar */}
      <DiffFilterBar
        kindFilter={kindFilter}
        onKindFilterChange={setKindFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        totalDiffCount={totalDiffCount}
        changedCount={changed.length}
        addedCount={added.length}
        removedCount={removed.length}
      />

      {/* Diff Entries List */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {totalFilteredCount === 0 ? (
          <Empty message="No differences matching current filter criteria" />
        ) : (
          <div className="flex flex-col">
            {(kindFilter === 'all' || kindFilter === 'changed') && filteredChanged.length > 0 && (
              <div className="flex flex-col">
                <div className="bg-surface-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-warn border-b border-border">
                  Changed ({filteredChanged.length.toLocaleString()})
                </div>
                {filteredChanged.slice(0, SECTION_MAX).map((d) => (
                  <DiffRow key={diffRowKey(d)} d={d} fileId={compare.id} openFileId={selectEntryInFile} kind="changed" />
                ))}
              </div>
            )}

            {(kindFilter === 'all' || kindFilter === 'added') && filteredAdded.length > 0 && (
              <div className="flex flex-col">
                <div className="bg-surface-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ok border-b border-border">
                  Added (+{filteredAdded.length.toLocaleString()})
                </div>
                {filteredAdded.slice(0, SECTION_MAX).map((d) => (
                  <DiffRow key={diffRowKey(d)} d={d} fileId={compare.id} openFileId={selectEntryInFile} kind="added" />
                ))}
              </div>
            )}

            {(kindFilter === 'all' || kindFilter === 'removed') && filteredRemoved.length > 0 && (
              <div className="flex flex-col">
                <div className="bg-surface-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-err border-b border-border">
                  Removed (−{filteredRemoved.length.toLocaleString()})
                </div>
                {filteredRemoved.slice(0, SECTION_MAX).map((d) => (
                  <DiffRow key={diffRowKey(d)} d={d} fileId={active.id} openFileId={selectEntryInFile} kind="removed" />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
