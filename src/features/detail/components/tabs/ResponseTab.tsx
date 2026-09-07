import type { NormalizedEntry } from '../../../../shared/types/har'
import { formatBytes } from '../../../../shared/lib/format'
import { CopyButton, KVPairs } from '../../../../shared/ui/ui'
import { SectionTitle } from './Shared'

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
