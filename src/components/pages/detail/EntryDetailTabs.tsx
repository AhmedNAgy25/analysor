import type { ReactNode } from 'react'
import type { NormalizedEntry } from '../../../lib/har'
import { formatBytes, formatClock, formatMs } from '../../../lib/format'
import { CopyButton, KVPairs } from '../../shared/ui'
import { TimingBar } from '../../shared/TimingBar'

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h4 className="mb-0.5 mt-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-text-faint">
      {children}
    </h4>
  )
}

export function OverviewTab({ e }: { e: NormalizedEntry }) {
  const req = e.raw.request
  const res = e.raw.response
  return (
    <div className="flex flex-col gap-1 p-2">
      <TimingBar e={e} showLegend />
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 border-t border-border/60 pt-1.5 font-mono text-[10.5px] md:grid-cols-4">
        <span className="text-text-faint">Total time: <span className="text-text">{formatMs(e.time)}</span></span>
        <span className="text-text-faint">Started: <span className="text-text">{formatClock(e.startedAt)}</span></span>
        <span className="text-text-faint">IP: <span className="text-text">{e.serverIPAddress || '-'}</span></span>
        <span className="text-text-faint">Conn: <span className="text-text">{e.connection || '-'}</span></span>
        <span className="text-text-faint">HTTP: <span className="text-text">{res.httpVersion || req.httpVersion || '-'}</span></span>
        <span className="text-text-faint">Size: <span className="text-text">{formatBytes(e.transferSize)}</span></span>
        <span className="text-text-faint">Redirect: <span className="text-text">{e.redirectURL || '-'}</span></span>
        <span className="text-text-faint">Page: <span className="text-text">{e.pageref || '-'}</span></span>
      </div>
    </div>
  )
}

export function RequestTab({ e }: { e: NormalizedEntry }) {
  return (
    <div className="flex flex-col gap-1 p-1">
      <div className="flex items-center gap-2 px-1.5">
        <SectionTitle>Headers ({e.requestHeaders.length})</SectionTitle>
        <span className="ml-auto pb-0.5">
          <CopyButton text={e.requestHeaders.map((h) => `${h.name}: ${h.value}`).join('\n')} label="All" />
        </span>
      </div>
      <KVPairs data={e.requestHeaders} empty="No request headers" />
      {e.queryString.length > 0 && (
        <>
          <SectionTitle>Query string ({e.queryString.length})</SectionTitle>
          <KVPairs data={e.queryString} empty="No query params" />
        </>
      )}
      {e.requestCookies.length > 0 && (
        <>
          <SectionTitle>Cookies ({e.requestCookies.length})</SectionTitle>
          <KVPairs data={e.requestCookies} empty="No cookies" />
        </>
      )}
      {e.hasPostData && (
        <>
          <SectionTitle>POST data ({e.postDataMimeType || 'unknown'})</SectionTitle>
          <pre className="max-h-[30vh] overflow-auto whitespace-pre-wrap break-all px-2 font-mono text-[10.5px] text-text select-text">
            {e.postDataText.slice(0, 500_000)}
          </pre>
        </>
      )}
    </div>
  )
}

export function ResponseTab({ e }: { e: NormalizedEntry }) {
  return (
    <div className="flex flex-col gap-1 p-1">
      <div className="flex items-center gap-2 px-1.5">
        <SectionTitle>Headers ({e.responseHeaders.length})</SectionTitle>
        <span className="ml-auto pb-0.5">
          <CopyButton text={e.responseHeaders.map((h) => `${h.name}: ${h.value}`).join('\n')} label="All" />
        </span>
      </div>
      <KVPairs data={e.responseHeaders} empty="No response headers" />
      {e.responseCookies.length > 0 && (
        <>
          <SectionTitle>Set-Cookie ({e.responseCookies.length})</SectionTitle>
          <KVPairs data={e.responseCookies} empty="No cookies" />
        </>
      )}
      <div className="px-2 pb-1 font-mono text-[10.5px] text-text-faint">
        {e.status} {e.statusText} · body {formatBytes(e.bodySize)} · headers {formatBytes(e.headersSize)} · transferred{' '}
        {formatBytes(e.transferSize)}
        {e.error && <span className="text-err"> · error: {e.error}</span>}
      </div>
    </div>
  )
}

export function CacheTab({ e }: { e: NormalizedEntry }) {
  const cache = e.raw.cache
  const initiator = e.raw._initiator
  return (
    <div className="flex flex-col gap-1 p-2 font-mono text-[10.5px]">
      <div className="grid grid-cols-1 gap-1 md:grid-cols-2">
        <div className="flex flex-col gap-1 rounded border border-border bg-surface-2 p-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-faint">Initiator</span>
          <span className="text-text-dim">Type: <span className="text-text">{e.initiatorType || '-'}</span></span>
          <span className="break-all text-text-dim">
            Url: <span className="text-text">{e.initiatorUrl || '-'}</span>
          </span>
          {initiator?.stack && (
            <div className="max-h-50 overflow-auto">
              {initiator.stack.callFrames.slice(0, 20).map((f, i) => (
                <div key={i} className="break-all text-text-faint">
                  {f.functionName || '(anonymous)'} @ {f.url}:{f.lineNumber}:{f.columnNumber}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1 rounded border border-border bg-surface-2 p-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-faint">Cache</span>
          <span className="text-text-dim">
            Before: <span className="text-text">{cache.beforeRequest ? `hitCount ${cache.beforeRequest.hitCount}` : 'none'}</span>
          </span>
          <span className="text-text-dim">
            After: <span className="text-text">{cache.afterRequest ? `hitCount ${cache.afterRequest.hitCount}` : 'none'}</span>
          </span>
          <span className="text-text-dim">
            Priority: <span className="text-text">{e.raw._priority || '-'}</span>
          </span>
          <span className="text-text-dim">
            Resource type: <span className="text-text">{e.resourceType || '-'}</span>
          </span>
          <span className="text-text-dim">
            Connection id: <span className="text-text">{e.raw._connectionId || '-'}</span>
          </span>
        </div>
      </div>
      {e.timingsRaw._blocked_queueing !== undefined && (
        <>
          <SectionTitle>Extended timings</SectionTitle>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 px-1.5 md:grid-cols-4">
            {Object.entries(e.timingsRaw)
              .filter(([, v]) => typeof v === 'number' && (v as number) > 0)
              .map(([k, v]) => (
                <span key={k} className="text-text-faint">
                  {k}: <span className="text-text">{formatMs(v as number)}</span>
                </span>
              ))}
          </div>
        </>
      )}
    </div>
  )
}
