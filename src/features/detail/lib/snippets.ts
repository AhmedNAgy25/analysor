import type { NormalizedEntry } from '../../../shared/types/har'

export function buildCurl(e: NormalizedEntry): string {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  const sep = ' \\\n'
  const lines = [`curl -X ${e.method} ${q(e.url.full)}`]
  for (const h of e.requestHeaders) {
    lines.push(`  -H ${q(`${h.name}: ${h.value}`)}`)
  }
  if (e.hasPostData && e.postDataText) {
    lines.push(`  --data-raw ${q(e.postDataText.slice(0, 10_000))}`)
  }
  return lines.join(sep)
}

export function buildFetchSnippet(e: NormalizedEntry): string {
  const headers: Record<string, string> = {}
  for (const h of e.requestHeaders) {
    headers[h.name] = h.value
  }

  const options: Record<string, unknown> = {
    method: e.method,
    headers,
  }

  if (e.hasPostData && e.postDataText) {
    options.body = e.postDataText.slice(0, 10_000)
  }

  return `fetch(${JSON.stringify(e.url.full)}, ${JSON.stringify(options, null, 2)})
  .then(res => res.json())
  .then(data => console.log(data))
  .catch(err => console.error(err));`
}

export function buildPythonSnippet(e: NormalizedEntry): string {
  const headersObj: Record<string, string> = {}
  for (const h of e.requestHeaders) {
    headersObj[h.name] = h.value
  }

  const lines = [
    'import requests',
    '',
    `url = ${JSON.stringify(e.url.full)}`,
    `headers = ${JSON.stringify(headersObj, null, 4)}`,
  ]

  if (e.hasPostData && e.postDataText) {
    lines.push(`payload = ${JSON.stringify(e.postDataText.slice(0, 5000))}`)
    lines.push(`response = requests.request(${JSON.stringify(e.method)}, url, headers=headers, data=payload)`)
  } else {
    lines.push(`response = requests.request(${JSON.stringify(e.method)}, url, headers=headers)`)
  }

  lines.push('print(response.status_code)')
  lines.push('print(response.text)')

  return lines.join('\n')
}
