import { useState } from 'react'
import type { HarWebSocketMessage } from '../../../../shared/types/har'
import { formatBytes } from '../../../../shared/lib/format'
import { cx } from '../../../../shared/lib/cx'
import { CopyButton } from '../../../../shared/ui/ui'
import { getOpcodeLabel } from '../../lib/websocket'

export interface WebSocketFrameViewerProps {
  selectedMsg: HarWebSocketMessage | undefined
}

export function WebSocketFrameViewer({ selectedMsg }: WebSocketFrameViewerProps) {
  const [prettyJson, setPrettyJson] = useState(true)

  if (!selectedMsg) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-xs text-text-faint">
        Select a message to inspect its payload
      </div>
    )
  }

  let displayPayload = selectedMsg.data || ''
  let isJson = false
  if (selectedMsg.data) {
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
    <div className="flex flex-col rounded border border-border bg-surface-2 p-2">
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
    </div>
  )
}
