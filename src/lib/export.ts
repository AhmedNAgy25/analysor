import type { NormalizedEntry } from './har'
import { showToast } from './toast'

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

export function exportFilteredHar(entries: NormalizedEntry[], originalFilename: string) {
  const harDoc = {
    log: {
      version: '1.2',
      creator: { name: 'Analysor Export', version: '1.0' },
      entries: entries.map((e) => e.raw),
    },
  }
  const jsonStr = JSON.stringify(harDoc, null, 2)
  downloadBlob(jsonStr, 'application/json', originalFilename.replace(/\.har$/i, '') + '.filtered.har')
  showToast('✓ Filtered HAR exported', 'success')
}

export function exportJson(entries: NormalizedEntry[], filename: string) {
  const data = entries.map((e) => ({
    index: e.index,
    method: e.method,
    url: e.url.full,
    status: e.status,
    statusText: e.statusText,
    transferSize: e.transferSize,
    timeMs: e.time,
    ttfbMs: e.timings.wait,
    mimeType: e.mimeType,
  }))
  downloadBlob(JSON.stringify(data, null, 2), 'application/json', filename.replace(/\.har$/i, '') + '.json')
  showToast('✓ JSON exported', 'success')
}

export function exportCsv(entries: NormalizedEntry[], filename: string) {
  const headers = ['Index', 'Method', 'URL', 'Status', 'TransferSize', 'TimeMs', 'TTFBMs', 'MimeType']
  const rows = entries.map((e) => [
    e.index,
    `"${e.method}"`,
    `"${e.url.full.replace(/"/g, '""')}"`,
    e.status,
    e.transferSize,
    e.time.toFixed(1),
    e.timings.wait.toFixed(1),
    `"${e.mimeType}"`,
  ])
  const csvStr = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  downloadBlob(csvStr, 'text/csv', filename.replace(/\.har$/i, '') + '.csv')
  showToast('✓ CSV exported', 'success')
}

function downloadBlob(content: string, type: string, name: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
