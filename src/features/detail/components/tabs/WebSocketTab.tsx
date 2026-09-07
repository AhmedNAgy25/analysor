import { useMemo, useState } from 'react'
import type { NormalizedEntry, HarWebSocketMessage } from '../../../../shared/types/har'
import { formatBytes } from '../../../../shared/lib/format'
import { cx } from '../../../../shared/lib/cx'
import { WebSocketFrameTable } from './WebSocketFrameTable'
import { WebSocketFrameViewer } from './WebSocketFrameViewer'

export function WebSocketTab({ e }: { e: NormalizedEntry }) {
  const rawMessages = useMemo(() => e.webSocketMessages ?? [], [e.webSocketMessages])
  const [filterType, setFilterType] = useState<'all' | 'send' | 'receive'>('all')
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    (e.webSocketMessages?.length ?? 0) > 0 ? 0 : null,
  )

  const stats = useMemo(() => {
    let sentCount = 0
    let recvCount = 0
    let sentBytes = 0
    let recvBytes = 0
    for (const m of rawMessages) {
      const len = m.data ? m.data.length : 0
      if (m.type === 'send') {
        sentCount++
        sentBytes += len
      } else {
        recvCount++
        recvBytes += len
      }
    }
    return { sentCount, recvCount, sentBytes, recvBytes, total: rawMessages.length }
  }, [rawMessages])

  const filtered = useMemo(() => {
    return rawMessages.filter((m) => {
      if (filterType !== 'all' && m.type !== filterType) return false
      if (search && !m.data.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [rawMessages, filterType, search])

  if (rawMessages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-text-dim">
        <div className="font-mono text-sm font-semibold text-text">
          {e.status === 101 ? 'WebSocket Handshake (101 Switching Protocols)' : 'No WebSocket Messages'}
        </div>
        <p className="mt-1 max-w-md text-xs text-text-faint">
          {e.status === 101
            ? 'The WebSocket connection was upgraded, but no frame messages (_webSocketMessages) were recorded in this HAR capture.'
            : 'This entry does not contain any recorded WebSocket or streaming frame messages.'}
        </p>
      </div>
    )
  }

  const selectedMsg: HarWebSocketMessage | undefined =
    selectedIndex !== null ? rawMessages[selectedIndex] : undefined

  return (
    <div className="flex flex-col gap-2 p-2">
      {/* Summary and Controls Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-2 text-xs">
        <div className="flex items-center gap-1 rounded bg-surface-2 p-0.5 border border-border">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={cx(
              'rounded px-2 py-0.5 font-medium transition-colors',
              filterType === 'all'
                ? 'bg-surface-3 text-text shadow-sm'
                : 'text-text-dim hover:text-text',
            )}
          >
            All ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('send')}
            className={cx(
              'rounded px-2 py-0.5 font-medium transition-colors',
              filterType === 'send'
                ? 'bg-surface-3 text-text shadow-sm'
                : 'text-text-dim hover:text-text',
            )}
          >
            Sent ({stats.sentCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('receive')}
            className={cx(
              'rounded px-2 py-0.5 font-medium transition-colors',
              filterType === 'receive'
                ? 'bg-surface-3 text-text shadow-sm'
                : 'text-text-dim hover:text-text',
            )}
          >
            Received ({stats.recvCount})
          </button>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter messages..."
          className="h-7 min-w-[140px] flex-1 rounded border border-border bg-surface-2 px-2 text-xs text-text placeholder:text-text-faint focus:border-accent focus:outline-none"
        />

        <div className="flex items-center gap-2 font-mono text-[11px] text-text-faint">
          <span>
            Sent: <span className="text-text">{formatBytes(stats.sentBytes)}</span>
          </span>
          <span>
            Recv: <span className="text-text">{formatBytes(stats.recvBytes)}</span>
          </span>
        </div>
      </div>

      {/* Main Content: Split Grid */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        <WebSocketFrameTable
          rawMessages={rawMessages}
          filteredMessages={filtered}
          selectedIndex={selectedIndex}
          onSelectIndex={setSelectedIndex}
          reqStart={e.startedAt}
        />
        <WebSocketFrameViewer selectedMsg={selectedMsg} />
      </div>
    </div>
  )
}
