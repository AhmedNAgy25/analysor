import type { NormalizedEntry } from '../../../../shared/types/har'
import { formatBytes, formatClock, formatMs } from '../../../../shared/lib/format'
import { TimingBar } from '../../../../shared/ui/TimingBar'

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
