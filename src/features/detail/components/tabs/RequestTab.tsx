import type { NormalizedEntry } from '../../../../shared/types/har'
import { CopyButton, KVPairs } from '../../../../shared/ui/ui'
import { SectionTitle } from './Shared'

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
