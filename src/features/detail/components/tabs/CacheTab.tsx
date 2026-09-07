import type { NormalizedEntry } from '../../../../shared/types/har'
import { formatMs } from '../../../../shared/lib/format'
import { SectionTitle } from './Shared'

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
              {initiator.stack.callFrames.slice(0, 20).map((f: any, i: number) => (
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
            Before: <span className="text-text">{cache?.beforeRequest ? `hitCount ${cache.beforeRequest.hitCount}` : 'none'}</span>
          </span>
          <span className="text-text-dim">
            After: <span className="text-text">{cache?.afterRequest ? `hitCount ${cache.afterRequest.hitCount}` : 'none'}</span>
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
