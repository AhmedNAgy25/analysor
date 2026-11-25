import type { DiffEntry } from '../lib/diff'
import { MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url'

export interface DiffRowProps {
  d: DiffEntry
  fileId: string
  openFileId: (id: string, index: number) => void
  kind: 'added' | 'removed' | 'changed'
}

export function DiffRow({ d, fileId, openFileId, kind }: DiffRowProps) {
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
        <span className="text-text-faint">{displayHost(e.url)}</span>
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
