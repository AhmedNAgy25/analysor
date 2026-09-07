import type { NormalizedEntry } from './har'
import { showToast } from '../../../shared/lib/toast'

export { buildCurl, buildFetchSnippet, buildPythonSnippet } from '../../detail/lib/snippets'

export function exportFilteredHar(
  entries: NormalizedEntry[],
  originalFilename: string,
  pages?: { id: string; title: string; startedAt?: number }[],
) {
  const referencedPageRefs = new Set(entries.map((e) => e.pageref).filter(Boolean))
  const relevantPages = pages?.filter((p) => referencedPageRefs.has(p.id))

  const harDoc = {
    log: {
      version: '1.2',
      creator: { name: 'Analysor Export', version: '1.0' },
      pages:
        relevantPages && relevantPages.length > 0
          ? relevantPages.map((p) => ({
              id: p.id,
              title: p.title || p.id,
              startedDateTime: p.startedAt ? new Date(p.startedAt).toISOString() : new Date().toISOString(),
              pageTimings: { onLoad: -1, onContentLoad: -1 },
            }))
          : undefined,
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
