import type { NormalizedEntry } from '../../../shared/types/har'

export function buildCurl(e: NormalizedEntry): string {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  const sep = ' \\\n'
  const lines = [`curl -X ${e.method} ${q(e.url.full)}`]
  for (const h of e.requestHeaders) lines.push(`  -H ${q(`${h.name}: ${h.value}`)}`)
  if (e.hasPostData) lines.push(`  --data-raw ${q(e.postDataText.slice(0, 10000))}`)
  return lines.join(sep)
}
