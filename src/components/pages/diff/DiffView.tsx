import { useMemo, useState } from 'react'
import { diffHars, type DiffEntry } from '../../../lib/diff'
import { loadFiles, selectEntryInFile, setActive, setCompare, useStore } from '../../../store'
import { Empty, MethodBadge, StatusBadge, Icon } from '../../shared/ui'
import { UploadButton } from '../../shared/UploadButton'
import { Select } from '../../shared/Select'
import { formatBytes, formatMs } from '../../../lib/format'
import { cx } from '../../../lib/cx'

const SECTION_MAX = 300

function DiffRow({
  d,
  fileId,
  openFileId,
  kind,
}: {
  d: DiffEntry
  fileId: string
  openFileId: (id: string, index: number) => void
  kind: 'added' | 'removed' | 'changed'
}) {
  const e = d.b ?? d.a
  if (!e) return null
  const other = d.a && d.b ? d.a : undefined
  return (
    <div
      className="flex cursor-pointer items-center gap-2 border-b border-border/40 px-2.5 py-1.5 hover:bg-surface-2 transition-colors select-none"
      onClick={() => openFileId(fileId, e.index)}
      title={d.key}
    >
      <MethodBadge method={e.method} />
      <StatusBadge status={e.status} />

      <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-text-dim" dir="ltr">
        <span className="text-text-faint">{e.url.host}</span>
        <span className="text-text font-medium">{e.url.pathname}</span>
      </span>

      {kind === 'removed' ? (
        <span className="shrink-0 rounded bg-err/10 border border-err/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-err">
          − removed
        </span>
      ) : kind === 'added' ? (
        <span className="shrink-0 rounded bg-ok/10 border border-ok/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ok">
          + added
        </span>
      ) : other ? (
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center items-end gap-0.5 sm:gap-2 font-mono text-[10.5px]">
          {other.status !== e.status && (
            <span className="text-warn">
              {other.status} → {e.status}
            </span>
          )}
          {other.transferSize !== e.transferSize && (
            <span className="text-text-dim hidden sm:inline">
              {formatBytes(other.transferSize)} → {formatBytes(e.transferSize)}
            </span>
          )}
          {other.time !== e.time && (
            <span className={e.time > other.time ? 'text-err' : 'text-ok'}>
              {formatMs(other.time)} → {formatMs(e.time)}
            </span>
          )}
        </div>
      ) : null}
    </div>
  )
}

export function DiffView() {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const compareId = useStore((s) => s.compareId)

  const [kindFilter, setKindFilter] = useState<'all' | 'changed' | 'added' | 'removed'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const active = useMemo(() => files.find((f) => f.id === activeId) ?? null, [files, activeId])
  
  // Auto-fallback: if 2+ files exist and compareId is not selected, pick another file automatically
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

  const bytesDiff = compare.stats.totalBytes - active.stats.totalBytes
  const timeDiff = compare.stats.avgTime - active.stats.avgTime
  const reqDiff = compare.stats.total - active.stats.total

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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 p-2 bg-surface-2/50 border-b border-border shrink-0">
        <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-[10px] uppercase font-medium text-text-faint">Total Requests</span>
          <span className="font-mono text-sm font-semibold text-text">
            {active.stats.total.toLocaleString()} → {compare.stats.total.toLocaleString()}
          </span>
          <span className={cx('text-[10.5px] font-mono', reqDiff >= 0 ? 'text-ok' : 'text-err')}>
            {reqDiff >= 0 ? `+${reqDiff}` : reqDiff} requests
          </span>
        </div>

        <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-[10px] uppercase font-medium text-text-faint">Total Transfer</span>
          <span className="font-mono text-sm font-semibold text-text">
            {formatBytes(active.stats.totalBytes)} → {formatBytes(compare.stats.totalBytes)}
          </span>
          <span className={cx('text-[10.5px] font-mono', bytesDiff <= 0 ? 'text-ok' : 'text-err')}>
            {bytesDiff >= 0 ? `+${formatBytes(bytesDiff)}` : `−${formatBytes(Math.abs(bytesDiff))}`}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-[10px] uppercase font-medium text-text-faint">Avg Response Time</span>
          <span className="font-mono text-sm font-semibold text-text">
            {formatMs(active.stats.avgTime)} → {formatMs(compare.stats.avgTime)}
          </span>
          <span className={cx('text-[10.5px] font-mono', timeDiff <= 0 ? 'text-ok' : 'text-err')}>
            {timeDiff >= 0 ? `+${formatMs(timeDiff)} slower` : `−${formatMs(Math.abs(timeDiff))} faster`}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-[10px] uppercase font-medium text-text-faint">Changes Summary</span>
          <span className="font-mono text-sm font-semibold text-text">
            {totalDiffCount.toLocaleString()} differences
          </span>
          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <span className="text-warn">~{changed.length} changed</span>
            <span className="text-ok">+{added.length} added</span>
            <span className="text-err">−{removed.length} removed</span>
          </div>
        </div>
      </div>

      {/* Diff Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-border bg-surface px-2 py-1.5 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide w-full sm:w-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setKindFilter('all')}
            className={cx(
              'btn-sm h-6 text-[11px]',
              kindFilter === 'all' ? 'bg-surface-3 text-text font-semibold border-accent/40' : 'text-text-dim',
            )}
          >
            All ({totalDiffCount})
          </button>
          <button
            type="button"
            onClick={() => setKindFilter('changed')}
            className={cx(
              'btn-sm h-6 text-[11px]',
              kindFilter === 'changed' ? 'bg-warn/15 text-warn font-semibold border-warn/40' : 'text-text-dim',
            )}
          >
            Changed (~{changed.length})
          </button>
          <button
            type="button"
            onClick={() => setKindFilter('added')}
            className={cx(
              'btn-sm h-6 text-[11px]',
              kindFilter === 'added' ? 'bg-ok/15 text-ok font-semibold border-ok/40' : 'text-text-dim',
            )}
          >
            Added (+{added.length})
          </button>
          <button
            type="button"
            onClick={() => setKindFilter('removed')}
            className={cx(
              'btn-sm h-6 text-[11px]',
              kindFilter === 'removed' ? 'bg-err/15 text-err font-semibold border-err/40' : 'text-text-dim',
            )}
          >
            Removed (−{removed.length})
          </button>
        </div>

        <div className="relative flex items-center w-full sm:w-auto sm:ml-auto">
          <Icon name="search" className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-text-faint z-10" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search diff entries…"
            className="field w-full sm:w-[200px] pl-7 pr-2 font-mono text-text placeholder:text-text-faint"
          />
        </div>
      </div>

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
                  <DiffRow key={d.key} d={d} fileId={compare.id} openFileId={selectEntryInFile} kind="changed" />
                ))}
              </div>
            )}

            {(kindFilter === 'all' || kindFilter === 'added') && filteredAdded.length > 0 && (
              <div className="flex flex-col">
                <div className="bg-surface-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ok border-b border-border">
                  Added (+{filteredAdded.length.toLocaleString()})
                </div>
                {filteredAdded.slice(0, SECTION_MAX).map((d) => (
                  <DiffRow key={d.key} d={d} fileId={compare.id} openFileId={selectEntryInFile} kind="added" />
                ))}
              </div>
            )}

            {(kindFilter === 'all' || kindFilter === 'removed') && filteredRemoved.length > 0 && (
              <div className="flex flex-col">
                <div className="bg-surface-2 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-err border-b border-border">
                  Removed (−{filteredRemoved.length.toLocaleString()})
                </div>
                {filteredRemoved.slice(0, SECTION_MAX).map((d) => (
                  <DiffRow key={d.key} d={d} fileId={active.id} openFileId={selectEntryInFile} kind="removed" />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
