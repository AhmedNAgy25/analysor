import type { HarFile } from '../../../store/types'
import { escapeHtml, formatBytes, formatMs } from '../../../shared/lib/format'
import { analyzeHarPerformance } from './insights'
import { scanHarForSecrets } from '../../security'

export function generateExecutiveReportHtml(active: HarFile, compare?: HarFile | null): string {
  const insights = analyzeHarPerformance(active.har.entries)
  const security = scanHarForSecrets(active.har.entries)
  const slowest = [...active.har.entries].sort((a, b) => b.time - a.time).slice(0, 10)
  const errorCount = active.stats.failed.length

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Executive Performance Report - ${escapeHtml(active.name)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: rgb(15, 23, 42); color: rgb(248, 250, 252); margin: 0; padding: 32px; }
    .card { background: rgb(30, 41, 59); border: 1px solid rgb(51, 65, 85); border-radius: 12px; padding: 20px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
    h1, h2, h3 { margin-top: 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
    .stat-box { background: rgb(15, 23, 42); border: 1px solid rgb(51, 65, 85); border-radius: 8px; padding: 12px 16px; }
    .stat-val { font-size: 24px; font-weight: 700; color: rgb(56, 189, 248); font-family: monospace; }
    .stat-lbl { font-size: 11px; text-transform: uppercase; color: rgb(148, 163, 184); letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid rgb(51, 65, 85); }
    th { background: rgb(15, 23, 42); color: rgb(148, 163, 184); font-weight: 600; text-transform: uppercase; font-size: 11px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; font-family: monospace; }
    .badge-ok { background: rgba(34,197,94,0.2); color: rgb(74, 222, 128); }
    .badge-warn { background: rgba(234,179,8,0.2); color: rgb(250, 204, 21); }
    .badge-err { background: rgba(239,68,68,0.2); color: rgb(248, 113, 113); }
  </style>
</head>
<body>
  <div style="max-width: 960px; margin: 0 auto;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
      <div>
        <h1 style="font-size: 24px; margin-bottom: 4px;">Analysor Executive Report</h1>
        <div style="color: rgb(148, 163, 184); font-size: 13px;">Capture: <strong>${escapeHtml(active.name)}</strong> · Generated ${new Date().toLocaleString()}</div>
      </div>
      <div style="text-align: right;">
        <span class="badge ${insights.score >= 80 ? 'badge-ok' : insights.score >= 50 ? 'badge-warn' : 'badge-err'}" style="font-size: 18px; padding: 6px 16px;">
          Score: ${insights.score} / 100
        </span>
      </div>
    </div>

    <div class="card">
      <h2>Network KPI Summary</h2>
      <div class="grid">
        <div class="stat-box">
          <div class="stat-lbl">Total Requests</div>
          <div class="stat-val">${active.stats.total.toLocaleString()}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">Total Bytes</div>
          <div class="stat-val">${formatBytes(active.stats.totalBytes)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">Avg Latency</div>
          <div class="stat-val">${formatMs(active.stats.avgTime)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">Errors</div>
          <div class="stat-val" style="color: ${errorCount > 0 ? 'rgb(248, 113, 113)' : 'rgb(74, 222, 128)'};">${errorCount}</div>
        </div>
      </div>
    </div>

    ${
      compare
        ? `<div class="card">
      <h2>Capture Comparison vs ${escapeHtml(compare.name)}</h2>
      <div class="grid">
        <div class="stat-box">
          <div class="stat-lbl">Request Diff</div>
          <div class="stat-val">${active.stats.total} vs ${compare.stats.total}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">Bytes Diff</div>
          <div class="stat-val">${formatBytes(active.stats.totalBytes)} vs ${formatBytes(compare.stats.totalBytes)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">Avg Latency Diff</div>
          <div class="stat-val">${formatMs(active.stats.avgTime)} vs ${formatMs(compare.stats.avgTime)}</div>
        </div>
      </div>
    </div>`
        : ''
    }

    <div class="card">
      <h2>Security & Privacy Audit Findings</h2>
      <div style="margin-bottom: 12px; color: rgb(148, 163, 184); font-size: 13px;">
        Total Credentials Detected: <strong>${security.totalFindings}</strong> (${security.authHeadersCount} auth headers, ${security.cookiesCount} cookies, ${security.queryTokensCount} query tokens).
      </div>
    </div>

    <div class="card">
      <h2>Top 10 Slowest Endpoints</h2>
      <table>
        <thead>
          <tr>
            <th>Method</th>
            <th>URL Path</th>
            <th>Status</th>
            <th>Wait (TTFB)</th>
            <th>Total Time</th>
          </tr>
        </thead>
        <tbody>
          ${slowest
            .map(
              (e) => `<tr>
            <td><span class="badge badge-ok">${escapeHtml(e.method)}</span></td>
            <td style="font-family: monospace;">${escapeHtml(e.url.host)}${escapeHtml(e.url.pathname)}</td>
            <td><span class="badge ${e.status >= 400 ? 'badge-err' : 'badge-ok'}">${e.status}</span></td>
            <td style="font-family: monospace;">${formatMs(e.timings.wait)}</td>
            <td style="font-family: monospace; font-weight: bold;">${formatMs(e.time)}</td>
          </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`
}

export function downloadExecutiveReport(active: HarFile, compare?: HarFile | null) {
  const htmlStr = generateExecutiveReportHtml(active, compare)
  const blob = new Blob([htmlStr], { type: 'text/html' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = sanitizeReportFilename(active.name)
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Derive a safe download filename from a HAR file name. Browsers already
 * strip path components from the download attribute, but control characters
 * and separators are normalized here so a crafted capture name cannot
 * produce a surprising filename.
 */
export function sanitizeReportFilename(fileName: string): string {
  const base = fileName
    .replace(/\.har$/i, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
    .trim()
  return `${base || 'report'}.executive-report.html`
}
