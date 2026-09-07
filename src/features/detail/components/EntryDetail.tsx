import { useState } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import { buildCurl, buildFetchSnippet, buildPythonSnippet } from '../lib/snippets'
import { formatClock } from '../../../shared/lib/format'
import { cx } from '../../../shared/lib/cx'
import { CopyButton, MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { BodyViewer } from './BodyViewer'
import { OverviewTab } from './tabs/OverviewTab'
import { RequestTab } from './tabs/RequestTab'
import { ResponseTab } from './tabs/ResponseTab'
import { CacheTab } from './tabs/CacheTab'
import { WebSocketTab } from './tabs/WebSocketTab'

type TabId = 'overview' | 'request' | 'response' | 'body' | 'cache' | 'ws'

export function EntryDetail({ e }: { e: NormalizedEntry }) {
  const [tab, setTab] = useState<TabId>('overview')

  const isWebSocket = Boolean(
    (e.webSocketMessages && e.webSocketMessages.length > 0) ||
      e.resourceType === 'websocket' ||
      e.status === 101,
  )

  const tabs: { id: TabId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'request', label: 'Request' },
    { id: 'response', label: 'Response' },
    { id: 'body', label: 'Body' },
    ...(isWebSocket
      ? [
          {
            id: 'ws' as const,
            label: `Messages${e.webSocketMessages && e.webSocketMessages.length > 0 ? ` (${e.webSocketMessages.length})` : ''}`,
          },
        ]
      : []),
    { id: 'cache', label: 'Cache / Initiator' },
  ]

  return (
    <div className="flex flex-col border-t border-border bg-surface">
      <div className="flex items-center gap-1 border-b border-border px-2 py-1">
        <MethodBadge method={e.method} />
        <StatusBadge status={e.status} />
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-text" title={e.url.full}>
          {e.url.full}
        </span>
        <CopyButton text={e.url.full} label="URL" />
        <CopyButton text={buildCurl(e)} label="cURL" />
        <CopyButton text={buildFetchSnippet(e)} label="Fetch" />
        <CopyButton text={buildPythonSnippet(e)} label="Python" />
      </div>

      <div className="flex items-center gap-0.5 border-b border-border/60 bg-surface-2 px-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cx(
              'rounded-t px-2 py-1 text-[11px] font-medium',
              tab === t.id
                ? 'border-b-2 border-accent text-text'
                : 'text-text-dim hover:text-text',
            )}
          >
            {t.label}
          </button>
        ))}
        <span className="ml-auto pb-0.5 font-mono text-[10px] text-text-faint">
          #{e.index + 1} · {formatClock(e.startedAt)}
        </span>
      </div>

      {tab === 'overview' && <OverviewTab e={e} />}
      {tab === 'request' && <RequestTab e={e} />}
      {tab === 'response' && <ResponseTab e={e} />}
      {tab === 'body' && <BodyViewer e={e} />}
      {tab === 'ws' && <WebSocketTab e={e} />}
      {tab === 'cache' && <CacheTab e={e} />}
    </div>
  )
}
