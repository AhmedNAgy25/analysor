import type { HarWebSocketMessage } from '../../../../shared/types/har'
import { formatBytes } from '../../../../shared/lib/format'
import { cx } from '../../../../shared/lib/cx'
import { getOpcodeLabel, formatFrameTime } from '../../lib/websocket'

export interface WebSocketFrameTableProps {
  rawMessages: HarWebSocketMessage[]
  filteredMessages: HarWebSocketMessage[]
  selectedIndex: number | null
  onSelectIndex: (index: number) => void
  reqStart: number
}

export function WebSocketFrameTable({
  rawMessages,
  filteredMessages,
  selectedIndex,
  onSelectIndex,
  reqStart,
}: WebSocketFrameTableProps) {
  return (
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
          {filteredMessages.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-text-faint">
                No frames match the current filter
              </td>
            </tr>
          ) : (
            filteredMessages.map((m, idx) => {
              const originalIndex = rawMessages.indexOf(m)
              const isSelected = selectedIndex === originalIndex
              const isSend = m.type === 'send'

              return (
                <tr
                  key={idx}
                  onClick={() => onSelectIndex(originalIndex)}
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
                    {formatFrameTime(m.time, reqStart)}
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
  )
}
