import { useMemo, useState } from 'react'
import type { NormalizedEntry } from '../../../../lib/har'
import type { HarWebSocketMessage } from '../../../../types/har'
import { formatBytes, formatClock } from '../../../../lib/format'
import { cx } from '../../../../lib/cx'
import { CopyButton } from '../../../shared/ui'

function getOpcodeLabel(opcode: number): string {
  switch (opcode) {
    case 0:
      return 'Continuation'
    case 1:
      return 'Text'
    case 2:
      return 'Binary'
    case 8:
      return 'Close'
    case 9:
      return 'Ping'
    case 10:
      return 'Pong'
    default:
      return `Opcode ${opcode}`
  }
}

function formatFrameTime(time: number, reqStart: number): string {
  if (!time) return '-'
  const epochMs = time > 1e11 ? time : time > 1e8 ? time * 1000 : null
  if (epochMs) {
    const delta = reqStart > 0 ? epochMs - reqStart : null
    if (delta !== null && delta >= 0) {
      return `+${(delta / 1000).toFixed(3)}s`
    }
    return formatClock(epochMs)
  }
  return `+${time.toFixed(2)}ms`
}

export function WebSocketTab({ e }: { e: NormalizedEntry }) {
  const rawMessages = useMemo(() => e.webSocketMessages ?? [], [e.webSocketMessages])
  const [filterType, setFilterType] = useState<'all' | 'send' | 'receive'>('all')
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    (e.webSocketMessages?.length ?? 0) > 0 ? 0 : null,
  )
  const [prettyJson, setPrettyJson] = useState(true)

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

  let displayPayload = selectedMsg?.data || ''
  let isJson = false
  if (selectedMsg?.data) {
    try {
      const parsed = JSON.parse(selectedMsg.data)
      isJson = true
      if (prettyJson) {
        displayPayload = JSON.stringify(parsed, null, 2)
      }
    } catch {
      isJson = false
    }
  }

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
        {/* Messages Table */}
        <div className="max-h-[360px] overflow-y-auto rounded border border-border bg-surface-2">
          <table className="w-full border-collapse font-mono text-[11px]">
            <thead className="sticky top-0 z-10 border-b border-border bg-surface-3 text-left text-text-dim">
              <tr>
                <th className="py-1 px-2 font-medium w-16">Dir</th>
                <th className="py-1 px-2 font-medium w-16">Type</th>
                <th className="py-1 px-2 font-medium w-16">Length</th>
                <th className="py-1 px-2 font-medium w-20">Time</th>
                <th className="py-1 px-2 font-medium">Data</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-text-faint">
                    No frames match the current filter
                  </td>
                </tr>
              ) : (
                filtered.map((m, idx) => {
                  const originalIndex = rawMessages.indexOf(m)
                  const isSelected = selectedIndex === originalIndex
                  const isSend = m.type === 'send'

                  return (
                    <tr
                      key={idx}
                      onClick={() => setSelectedIndex(originalIndex)}
                      className={cx(
                        'cursor-pointer border-b border-border/40 transition-colors',
                        isSelected
                          ? 'bg-accent/15 text-text'
                          : 'hover:bg-surface-3/50 text-text-dim',
                      )}
                    >
                      <td className="py-1 px-2">
                        <span
                          className={cx(
                            'inline-flex items-center gap-0.5 rounded px-1 py-0.2 text-[10px] font-semibold',
                            isSend
                              ? 'bg-accent/15 text-accent border border-accent/30'
                              : 'bg-ok/15 text-ok border border-ok/30',
                          )}
                        >
                          {isSend ? '↑ Send' : '↓ Recv'}
                        </span>
                      </td>
                      <td className="py-1 px-2 text-text-faint">{getOpcodeLabel(m.opcode)}</td>
                      <td className="py-1 px-2 text-text-faint">{formatBytes(m.data.length)}</td>
                      <td className="py-1 px-2 text-text-faint">
                        {formatFrameTime(m.time, e.startedAt)}
                      </td>
                      <td className="max-w-[180px] truncate py-1 px-2 text-text" title={m.data}>
                        {m.data}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Frame Detail Viewer */}
        <div className="flex flex-col rounded border border-border bg-surface-2 p-2">
          {selectedMsg ? (
            <>
              <div className="flex items-center justify-between border-b border-border/60 pb-1.5 mb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cx(
                      'rounded px-1.5 py-0.5 text-xs font-semibold',
                      selectedMsg.type === 'send'
                        ? 'bg-accent/15 text-accent border border-accent/30'
                        : 'bg-ok/15 text-ok border border-ok/30',
                    )}
                  >
                    {selectedMsg.type === 'send' ? 'Sent Frame' : 'Received Frame'}
                  </span>
                  <span className="font-mono text-xs text-text-dim">
                    {getOpcodeLabel(selectedMsg.opcode)} · {formatBytes(selectedMsg.data.length)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {isJson && (
                    <button
                      type="button"
                      onClick={() => setPrettyJson(!prettyJson)}
                      className={cx(
                        'rounded border px-1.5 py-0.5 font-mono text-[10.5px]',
                        prettyJson
                          ? 'border-accent text-accent bg-accent/10'
                          : 'border-border text-text-dim hover:text-text',
                      )}
                    >
                      JSON
                    </button>
                  )}
                  <CopyButton text={selectedMsg.data} label="Copy Payload" />
                </div>
              </div>
              <pre className="max-h-[300px] flex-1 overflow-auto rounded bg-surface p-2 font-mono text-xs text-text select-text whitespace-pre-wrap break-all">
                {displayPayload}
              </pre>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-xs text-text-faint">
              Select a message to inspect its payload
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
