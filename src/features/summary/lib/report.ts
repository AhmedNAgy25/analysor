import type { HarFile } from '../../../store/types'
import type { NormalizedEntry } from '../../../shared/types/har'
import { escapeHtml, formatBytes, formatMs } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url.js'
import { analyzeHarPerformance, type PerformanceInsightResult } from './insights'
import { computeRoi, type RoiAnalysis, type RoiTarget } from './roi'
import { computeStats, type Stats } from './stats'
import { scanHarForSecrets, type SecurityAuditResult } from '../../security/lib/index'
import {
  detectPrimaryOrigin,
  filterNoise,
  countNoiseByType,
  type NoiseCategory,
} from '../../../shared/lib/noise-filter.js'

export interface ExecutiveReportOptions {
  /**
   * Whether to exclude development tooling noise (HMR, WebSockets, maps,
   * browser extensions, background loopback daemons) from the report metrics.
   * Defaults to true.
   */
  filterDevNoise?: boolean
}

export interface LatencyPercentiles {
  p50: number
  p75: number
  p90: number
  p95: number
  p99: number
  max: number
  avg: number
}

function isStreamingOrWs(e: NormalizedEntry): boolean {
  const proto = (e.url.protocol || '').toLowerCase()
  return (
    e.status === 101 ||
    proto === 'ws' ||
    proto === 'wss' ||
    e.mimeType.toLowerCase().includes('event-stream') ||
    Boolean(e.raw.request?.url?.startsWith('ws:')) ||
    Boolean(e.raw.request?.url?.startsWith('wss:')) ||
    e.requestHeaders.some(
      (h) => h.name.toLowerCase() === 'upgrade' && h.value.toLowerCase().includes('websocket'),
    )
  )
}

function calculatePercentiles(entries: NormalizedEntry[]): LatencyPercentiles {
  const httpEntries = entries.filter((e) => !isStreamingOrWs(e))
  const target = httpEntries.length ? httpEntries : entries
  const times = target.map((e) => e.time).sort((a, b) => a - b)
  const p = (pct: number) =>
    times.length ? times[Math.floor((times.length * pct) / 100)] ?? 0 : 0
  const avg = times.length ? times.reduce((acc, t) => acc + t, 0) / times.length : 0

  return {
    p50: p(50),
    p75: p(75),
    p90: p(90),
    p95: p(95),
    p99: p(99),
    max: times.length ? times[times.length - 1] ?? 0 : 0,
    avg,
  }
}

function renderStyles(): string {
  return `
    :root {
      --bg: rgb(15, 23, 42);
      --card-bg: rgb(30, 41, 59);
      --card-bg-subtle: rgb(24, 33, 47);
      --border: rgb(51, 65, 85);
      --border-subtle: rgb(71, 85, 105);
      --text: rgb(248, 250, 252);
      --text-muted: rgb(148, 163, 184);
      --text-faint: rgb(100, 116, 139);
      --accent: rgb(56, 189, 248);
      --ok: rgb(74, 222, 128);
      --warn: rgb(250, 204, 21);
      --err: rgb(248, 113, 113);
      --purple: rgb(192, 132, 252);
    }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      margin: 0;
      padding: 32px 24px;
      line-height: 1.5;
      font-size: 13px;
      -webkit-font-smoothing: antialiased;
    }
    .container { max-width: 1040px; margin: 0 auto; }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 24px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
    }
    .card-title {
      font-size: 15px;
      font-weight: 700;
      margin: 0 0 16px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: var(--text);
      letter-spacing: -0.2px;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      letter-spacing: 0.2px;
    }
    .badge-ok { background: rgba(34, 197, 94, 0.15); color: var(--ok); border: 1px solid rgba(34, 197, 94, 0.3); }
    .badge-warn { background: rgba(234, 179, 8, 0.15); color: var(--warn); border: 1px solid rgba(234, 179, 8, 0.3); }
    .badge-err { background: rgba(239, 68, 68, 0.15); color: var(--err); border: 1px solid rgba(239, 68, 68, 0.3); }
    .badge-info { background: rgba(56, 189, 248, 0.15); color: var(--accent); border: 1px solid rgba(56, 189, 248, 0.3); }
    .badge-neutral { background: rgba(148, 163, 184, 0.15); color: var(--text-muted); border: 1px solid rgba(148, 163, 184, 0.3); }
    .badge-purple { background: rgba(168, 85, 247, 0.15); color: var(--purple); border: 1px solid rgba(168, 85, 247, 0.3); }

    /* KPI Grid */
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .kpi-box {
      background: var(--card-bg-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .kpi-lbl { font-size: 10.5px; text-transform: uppercase; color: var(--text-muted); font-weight: 600; letter-spacing: 0.6px; margin-bottom: 6px; }
    .kpi-val { font-size: 22px; font-weight: 800; color: var(--text); font-family: ui-monospace, SFMono-Regular, monospace; line-height: 1.1; }
    .kpi-sub { font-size: 11px; color: var(--text-muted); margin-top: 6px; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12.5px; }
    th {
      text-align: left;
      padding: 8px 10px;
      background: var(--card-bg-subtle);
      color: var(--text-muted);
      font-size: 10.5px;
      text-transform: uppercase;
      font-weight: 600;
      letter-spacing: 0.5px;
      border-bottom: 1px solid var(--border);
    }
    td { padding: 9px 10px; border-bottom: 1px solid var(--border); vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

    /* Visual Bars */
    .bar-track { background: rgba(51, 65, 85, 0.5); border-radius: 4px; height: 7px; overflow: hidden; display: flex; width: 100%; }
    .bar-segment { height: 100%; }

    /* Header & Verdict */
    .header-panel { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 24px; }
    .brand-tag { font-size: 11px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 4px; }
    .report-title { font-size: 24px; font-weight: 800; color: var(--text); margin: 0 0 6px 0; letter-spacing: -0.4px; }
    .report-meta { color: var(--text-muted); font-size: 12px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }

    /* Noise Sanitation Banner */
    .sanitation-banner {
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      font-size: 12px;
    }
    .sanitation-banner.sanitized {
      background: rgba(34, 197, 94, 0.08);
      border: 1px solid rgba(34, 197, 94, 0.25);
      color: rgb(220, 252, 231);
    }
    .sanitation-banner.raw {
      background: rgba(234, 179, 8, 0.08);
      border: 1px solid rgba(234, 179, 8, 0.25);
      color: rgb(254, 240, 138);
    }

    /* Print Controls */
    .btn-print {
      background: var(--card-bg);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s;
    }
    .btn-print:hover { background: var(--border); color: rgb(255, 255, 255); }

    /* Light Theme for Print */
    @media print {
      body {
        background: rgb(255, 255, 255);
        color: rgb(15, 23, 42);
        padding: 0;
        font-size: 11px;
      }
      .no-print { display: none !important; }
      .container { max-width: 100%; }
      .card {
        background: rgb(255, 255, 255);
        border: 1px solid rgb(203, 213, 225);
        box-shadow: none;
        page-break-inside: avoid;
        margin-bottom: 16px;
        padding: 14px 18px;
      }
      .kpi-box {
        background: rgb(248, 250, 252);
        border: 1px solid rgb(226, 232, 240);
        padding: 10px 12px;
      }
      .kpi-val { color: rgb(15, 23, 42); }
      .card-title { color: rgb(15, 23, 42); font-size: 13px; }
      th { background: rgb(241, 245, 249); color: rgb(71, 85, 105); }
      td { border-bottom: 1px solid rgb(226, 232, 240); color: rgb(30, 41, 59); }
      .sanitation-banner.sanitized { background: rgb(240, 253, 244); border-color: rgb(187, 247, 208); color: rgb(22, 101, 52); }
      .sanitation-banner.raw { background: rgb(254, 252, 232); border-color: rgb(254, 240, 138); color: rgb(133, 77, 14); }
    }
  `
}

function renderHeader(
  active: HarFile,
  filterDevNoise: boolean,
  totalNoiseCount: number,
  noiseCounts: Record<NoiseCategory, number>,
): string {
  const clientInfo = active.har.creator.name
    ? `${escapeHtml(active.har.creator.name)} ${escapeHtml(active.har.creator.version || '')}`
    : 'Standard HAR 1.2'

  return `
    <header class="header-panel">
      <div>
        <div class="brand-tag">Analysor Intelligence · Network Audit</div>
        <h1 class="report-title">Analysor Executive Report</h1>
        <div class="report-meta">
          <span>Capture: <strong style="color: var(--text);">${escapeHtml(active.name)}</strong></span>
          <span>·</span>
          <span>Size: ${formatBytes(active.size)}</span>
          <span>·</span>
          <span>Client: ${clientInfo}</span>
          <span>·</span>
          <span>Generated: ${escapeHtml(new Date().toLocaleString())}</span>
        </div>
      </div>
      <div class="no-print">
        <button type="button" class="btn-print" onclick="window.print()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 6 2 18 2 18 9"></polyline>
            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
            <rect x="6" y="14" width="12" height="8"></rect>
          </svg>
          Print / Save PDF
        </button>
      </div>
    </header>

    <div class="sanitation-banner ${filterDevNoise ? 'sanitized' : 'raw'}">
      <div style="display: flex; align-items: center; gap: 10px;">
        <span class="badge ${filterDevNoise ? 'badge-ok' : 'badge-warn'}">
          ${filterDevNoise ? '✓ Dev-Noise Sanitized' : '⚠️ Raw Unfiltered'}
        </span>
        <div>
          ${
            filterDevNoise
              ? `<strong>Production Traffic Mode:</strong> ${totalNoiseCount} dev noise requests excluded (${noiseCounts.dev_tooling} HMR/tooling, ${noiseCounts.browser_noise} browser extensions, ${noiseCounts.unrelated_loopback} local daemons). Metrics reflect authentic user experience.`
              : `<strong>Raw Capture Mode:</strong> All requests included without sanitation (${totalNoiseCount} dev-tooling / local background artifacts present).`
          }
        </div>
      </div>
      <div style="font-weight: 700; white-space: nowrap;">
        ${filterDevNoise ? 'Active Sanitation' : 'Unfiltered'}
      </div>
    </div>
  `
}

function renderExecutiveVerdict(
  insights: PerformanceInsightResult,
  roi: RoiAnalysis,
  stats: Stats,
  security: SecurityAuditResult,
  percentiles: LatencyPercentiles,
): string {
  const score = insights.score
  const grade = insights.grade || (score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 50 ? 'C' : 'F')
  const gradeLabel =
    grade === 'A'
      ? 'Optimal Performance'
      : grade === 'B'
        ? 'Solid Network Delivery'
        : grade === 'C'
          ? 'Noticeable Latency Penalties'
          : 'Critical Remediation Required'
  const gradeBadge =
    grade === 'A'
      ? 'badge-ok'
      : grade === 'B'
        ? 'badge-info'
        : grade === 'C'
          ? 'badge-warn'
          : 'badge-err'

  const successRate = stats.total > 0 ? (((stats.total - stats.errCount) / stats.total) * 100).toFixed(1) : '100'

  let verdictSummary = ''
  if (score >= 80) {
    verdictSummary = `Network delivery is solid with a median latency of ${formatMs(percentiles.p50)} and 95% of traffic responding within ${formatMs(percentiles.p95)}. Minor optimizations remain that could yield ~${formatMs(roi.cumulativeSavingsMs)} in potential latency savings.`
  } else if (score >= 65) {
    verdictSummary = `Network latency is moderate with p95 at ${formatMs(percentiles.p95)}. We identified ${roi.topRoiTargets.length} key bottlenecks and ${insights.totalIssues} performance anti-patterns. Addressing them could unlock ~${formatMs(roi.cumulativeSavingsMs)} in cumulative latency reduction.`
  } else {
    verdictSummary = `Significant performance and delivery inefficiencies were identified. Latency peaks at ${formatMs(percentiles.max)} with ${insights.highSeverityCount} high-severity issue(s). Remediation of top high-TTFB server bottlenecks could recover up to ~${formatMs(roi.cumulativeSavingsMs)}.`
  }

  return `
    <div class="card" style="border-left: 4px solid ${score >= 80 ? 'var(--ok)' : score >= 65 ? 'var(--accent)' : score >= 50 ? 'var(--warn)' : 'var(--err)'};">
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="font-size: 32px; font-weight: 900; color: var(--text); font-family: ui-monospace, SFMono-Regular, monospace; line-height: 1;">
            ${score}<span style="font-size: 16px; color: var(--text-muted); font-weight: 500;">/100</span>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="badge ${gradeBadge}" style="font-size: 12px; padding: 4px 10px;">Score: ${score} / 100 · ${grade} (${gradeLabel})</span>
            </div>
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 3px;">
              ${insights.totalIssues === 0 ? 'Zero performance issues flagged' : `${insights.totalIssues} audit finding(s) · ${insights.highSeverityCount} high severity`}
            </div>
          </div>
        </div>

        <div style="display: flex; gap: 12px; flex-wrap: wrap;">
          <div style="text-align: right;">
            <div style="font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 600;">Success Rate</div>
            <div style="font-size: 14px; font-weight: 700; color: ${stats.errCount > 0 ? 'var(--warn)' : 'var(--ok)'}; font-family: ui-monospace, SFMono-Regular, monospace;">
              ${successRate}%
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 600;">Potential Latency Savings</div>
            <div style="font-size: 14px; font-weight: 700; color: var(--ok); font-family: ui-monospace, SFMono-Regular, monospace;">
              ~${formatMs(roi.cumulativeSavingsMs)}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 10px; text-transform: uppercase; color: var(--text-muted); font-weight: 600;">Security Leaks</div>
            <div style="font-size: 14px; font-weight: 700; color: ${security.totalFindings > 0 ? 'var(--err)' : 'var(--ok)'}; font-family: ui-monospace, SFMono-Regular, monospace;">
              ${security.totalFindings}
            </div>
          </div>
        </div>
      </div>

      <p style="margin: 0; color: var(--text); font-size: 13px; line-height: 1.6;">
        ${verdictSummary}
      </p>
    </div>
  `
}

function renderKpiGrid(
  stats: Stats,
  percentiles: LatencyPercentiles,
  security: SecurityAuditResult,
  filterDevNoise: boolean,
  totalNoiseCount: number,
): string {
  return `
    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-lbl">Total Requests</div>
        <div class="kpi-val">${stats.total.toLocaleString()}</div>
        <div class="kpi-sub">${filterDevNoise ? `${totalNoiseCount} noise filtered` : 'All capture requests'}</div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">Total Transferred</div>
        <div class="kpi-val">${formatBytes(stats.totalBytes)}</div>
        <div class="kpi-sub">Network payload weight</div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">Median Latency (p50)</div>
        <div class="kpi-val" style="color: var(--accent);">${formatMs(percentiles.p50)}</div>
        <div class="kpi-sub">Typical user response</div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">95th Percentile (p95)</div>
        <div class="kpi-val" style="color: var(--warn);">${formatMs(percentiles.p95)}</div>
        <div class="kpi-sub">p90: ${formatMs(percentiles.p90)} · max: ${formatMs(percentiles.max)}</div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">Failed / 4xx / 5xx</div>
        <div class="kpi-val" style="color: ${stats.errCount > 0 ? 'var(--err)' : 'var(--ok)'};">
          ${stats.errCount}
        </div>
        <div class="kpi-sub">${stats.errCount === 0 ? 'Zero network failures' : `${stats.errCount} HTTP or network errors`}</div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">Credentials / Secrets</div>
        <div class="kpi-val" style="color: ${security.totalFindings > 0 ? 'var(--err)' : 'var(--ok)'};">
          ${security.totalFindings}
        </div>
        <div class="kpi-sub">${security.totalFindings === 0 ? 'No cleartext credentials' : `${security.authHeadersCount} auth, ${security.cookiesCount} cookies`}</div>
      </div>
    </div>
  `
}

function renderPillarsSection(insights: PerformanceInsightResult): string {
  if (!insights.pillars) return ''

  const pillarsList = [
    insights.pillars.serverSpeed,
    insights.pillars.latencyProfile,
    insights.pillars.transferEfficiency,
    insights.pillars.reliability,
  ]

  const gradeBadge =
    insights.grade === 'A'
      ? 'badge-ok'
      : insights.grade === 'B'
        ? 'badge-info'
        : insights.grade === 'C'
          ? 'badge-warn'
          : 'badge-err'

  return `
    <div class="card">
      <div class="card-title">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span>📊 Performance Pillars Health</span>
          <span class="badge ${gradeBadge}">
            Overall Grade ${insights.grade} (${insights.score}/100)
          </span>
        </div>
        <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">
          Proportional multi-dimensional health model
        </span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px;">
        ${pillarsList
          .map((p) => {
            const badge =
              p.score >= 80
                ? 'badge-ok'
                : p.score >= 60
                  ? 'badge-info'
                  : p.score >= 40
                    ? 'badge-warn'
                    : 'badge-err'
            const barBg =
              p.score >= 80
                ? 'var(--ok)'
                : p.score >= 60
                  ? 'var(--accent)'
                  : p.score >= 40
                    ? 'var(--warn)'
                    : 'var(--err)'
            return `
              <div style="background: var(--card-bg-subtle); border: 1px solid var(--border); border-radius: 8px; padding: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                  <span style="font-size: 11px; font-weight: 700; color: var(--text);">${escapeHtml(p.label)}</span>
                  <span class="badge ${badge} mono" style="font-size: 10px; padding: 2px 6px;">${p.score}/100</span>
                </div>
                <div class="bar-track" style="margin-bottom: 6px;">
                  <div class="bar-segment" style="width: ${p.score}%; background: ${barBg};"></div>
                </div>
                <div style="font-size: 10.5px; color: var(--text-muted); line-height: 1.35;">
                  <span style="font-weight: 600; color: var(--text-faint);">${Math.round(p.weight * 100)}% Weight:</span> ${escapeHtml(p.detail)}
                </div>
              </div>
            `
          })
          .join('')}
      </div>
    </div>
  `
}

function renderRoiSection(roi: RoiAnalysis): string {
  if (roi.topRoiTargets.length === 0) return ''

  return `
    <div class="card">
      <div class="card-title">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span>🎯 High-ROI Optimization Opportunities</span>
          <span class="badge badge-ok">~${formatMs(roi.cumulativeSavingsMs)} potential savings</span>
        </div>
        <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">
          Cumulative potential savings: <strong style="color: var(--ok);">${formatMs(roi.cumulativeSavingsMs)}</strong>
        </span>
      </div>

      ${
        roi.quickWins.length > 0
          ? `<div style="background: var(--card-bg-subtle); border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; border: 1px solid var(--border);">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--accent); letter-spacing: 0.5px; margin-bottom: 4px;">⚡ Executive Quick Wins</div>
          <ul style="margin: 0; padding-left: 18px; color: var(--text); font-size: 12px;">
            ${roi.quickWins.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
          </ul>
        </div>`
          : ''
      }

      <table>
        <thead>
          <tr>
            <th style="width: 50px;">Rank</th>
            <th>Endpoint</th>
            <th style="width: 80px;">Duration</th>
            <th style="width: 80px;">Server TTFB</th>
            <th style="width: 125px;">Potential Savings</th>
            <th>Recommended Action</th>
          </tr>
        </thead>
        <tbody>
          ${roi.topRoiTargets.slice(0, 5).map((t: RoiTarget) => renderRoiTargetRow(t)).join('')}
        </tbody>
      </table>
    </div>
  `
}

function renderRoiTargetRow(t: RoiTarget): string {
  const rankBadgeClass =
    t.roiScore >= 80 ? 'badge-err' : t.roiScore >= 50 ? 'badge-warn' : 'badge-neutral'

  let urlDisplay = t.url
  try {
    const parsed = new URL(t.url)
    urlDisplay = parsed.hostname + parsed.pathname
  } catch {
    // fallback to full url
  }

  return `
    <tr>
      <td><span class="badge ${rankBadgeClass} mono">#${t.rank}</span></td>
      <td class="mono" style="font-size: 11.5px; word-break: break-all;">
        <span style="color: var(--text-muted);">${escapeHtml(t.method)}</span> ${escapeHtml(urlDisplay)}
      </td>
      <td class="mono" style="font-weight: 600;">${formatMs(t.durationMs)}</td>
      <td class="mono" style="color: var(--warn);">${formatMs(t.ttfbMs)}</td>
      <td class="mono" style="color: var(--ok); font-weight: 700;">
        ~${formatMs(t.potentialSavingsMs)} <span style="font-size: 10px; color: var(--text-muted); font-weight: normal;">(-${t.potentialSavingsPercent}%)</span>
      </td>
      <td style="font-size: 11.5px; color: var(--text);">${escapeHtml(t.recommendation)}</td>
    </tr>
  `
}

function renderPercentilesSection(percentiles: LatencyPercentiles): string {
  return `
    <div class="card">
      <div class="card-title">
        <span>⏱️ Latency Percentiles Profile</span>
        <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">
          Average: <strong class="mono">${formatMs(percentiles.avg)}</strong> · Max: <strong class="mono">${formatMs(percentiles.max)}</strong>
        </span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 14px;">
        <div class="kpi-box" style="padding: 10px 12px;">
          <div class="kpi-lbl">p50 (Median)</div>
          <div class="kpi-val" style="font-size: 18px; color: var(--accent);">${formatMs(percentiles.p50)}</div>
        </div>
        <div class="kpi-box" style="padding: 10px 12px;">
          <div class="kpi-lbl">p75 Percentile</div>
          <div class="kpi-val" style="font-size: 18px;">${formatMs(percentiles.p75)}</div>
        </div>
        <div class="kpi-box" style="padding: 10px 12px;">
          <div class="kpi-lbl">p90 Percentile</div>
          <div class="kpi-val" style="font-size: 18px; color: var(--warn);">${formatMs(percentiles.p90)}</div>
        </div>
        <div class="kpi-box" style="padding: 10px 12px;">
          <div class="kpi-lbl">p95 Percentile</div>
          <div class="kpi-val" style="font-size: 18px; color: var(--warn);">${formatMs(percentiles.p95)}</div>
        </div>
        <div class="kpi-box" style="padding: 10px 12px;">
          <div class="kpi-lbl">p99 (Long Tail)</div>
          <div class="kpi-val" style="font-size: 18px; color: var(--err);">${formatMs(percentiles.p99)}</div>
        </div>
      </div>
    </div>
  `
}

function renderDistributionSection(stats: Stats): string {
  const mimeBuckets = stats.byMime.slice(0, 6)
  const totalMimeBytes = mimeBuckets.reduce((acc, b) => acc + b.bytes, 0) || 1

  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-title">📦 Content-Type Breakout</div>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th style="width: 70px;">Requests</th>
              <th style="width: 80px;">Transferred</th>
              <th style="width: 90px;">Share</th>
            </tr>
          </thead>
          <tbody>
            ${mimeBuckets
              .map((b) => {
                const pct = ((b.bytes / totalMimeBytes) * 100).toFixed(0)
                return `
                <tr>
                  <td><span class="badge badge-neutral mono">${escapeHtml(b.key)}</span></td>
                  <td class="mono">${b.count}</td>
                  <td class="mono">${formatBytes(b.bytes)}</td>
                  <td>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <div class="bar-track" style="flex: 1;">
                        <div class="bar-segment" style="width: ${pct}%; background: var(--accent);"></div>
                      </div>
                      <span class="mono" style="font-size: 10px; color: var(--text-muted); width: 30px;">${pct}%</span>
                    </div>
                  </td>
                </tr>`
              })
              .join('')}
          </tbody>
        </table>
      </div>

      <div class="card" style="margin-bottom: 24px;">
        <div class="card-title">🌐 Status & Top Domains</div>
        <table>
          <thead>
            <tr>
              <th>Domain</th>
              <th style="width: 70px;">Requests</th>
              <th style="width: 80px;">Transferred</th>
            </tr>
          </thead>
          <tbody>
            ${stats.byDomain.slice(0, 5).map((d) => `
              <tr>
                <td class="mono" style="font-size: 11.5px; word-break: break-all;">${escapeHtml(d.key)}</td>
                <td class="mono">${d.count}</td>
                <td class="mono">${formatBytes(d.bytes)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `
}

function renderComparisonSection(
  active: HarFile,
  compare: HarFile,
  activeStats: Stats,
  compareStats: Stats,
): string {
  const reqDelta = activeStats.total - compareStats.total
  const bytesDelta = activeStats.totalBytes - compareStats.totalBytes
  const medianDelta = activeStats.medianTime - compareStats.medianTime
  const errDelta = activeStats.errCount - compareStats.errCount

  return `
    <div class="card">
      <div class="card-title">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span>⚖️ Comparison vs ${escapeHtml(compare.name)}</span>
          <span class="badge badge-info">Comparative Delta</span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Metric</th>
            <th>Baseline (${escapeHtml(compare.name)})</th>
            <th>Current (${escapeHtml(active.name)})</th>
            <th>Net Delta</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Total Requests</strong></td>
            <td class="mono">${compareStats.total}</td>
            <td class="mono">${activeStats.total}</td>
            <td>
              <span class="badge ${reqDelta <= 0 ? 'badge-ok' : 'badge-warn'}">
                ${reqDelta > 0 ? `+${reqDelta}` : reqDelta} reqs
              </span>
            </td>
          </tr>
          <tr>
            <td><strong>Transferred Payload</strong></td>
            <td class="mono">${formatBytes(compareStats.totalBytes)}</td>
            <td class="mono">${formatBytes(activeStats.totalBytes)}</td>
            <td>
              <span class="badge ${bytesDelta <= 0 ? 'badge-ok' : 'badge-warn'}">
                ${bytesDelta > 0 ? `+${formatBytes(bytesDelta)}` : formatBytes(bytesDelta)}
              </span>
            </td>
          </tr>
          <tr>
            <td><strong>Median Latency (p50)</strong></td>
            <td class="mono">${formatMs(compareStats.medianTime)}</td>
            <td class="mono">${formatMs(activeStats.medianTime)}</td>
            <td>
              <span class="badge ${medianDelta <= 0 ? 'badge-ok' : 'badge-err'}">
                ${medianDelta > 0 ? `+${formatMs(medianDelta)}` : formatMs(medianDelta)}
              </span>
            </td>
          </tr>
          <tr>
            <td><strong>Failed / Errors</strong></td>
            <td class="mono">${compareStats.errCount}</td>
            <td class="mono">${activeStats.errCount}</td>
            <td>
              <span class="badge ${errDelta <= 0 ? 'badge-ok' : 'badge-err'}">
                ${errDelta > 0 ? `+${errDelta}` : errDelta}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `
}

function renderDiagnosticsAndSecurity(
  insights: PerformanceInsightResult,
  security: SecurityAuditResult,
): string {
  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-title">
          <span>🩺 Performance Diagnostics</span>
          <span class="badge ${insights.issues.length === 0 ? 'badge-ok' : 'badge-warn'}">
            ${insights.issues.length} issue(s)
          </span>
        </div>

        ${
          insights.issues.length === 0
            ? `<div style="color: var(--ok); font-size: 12px; padding: 12px 0;">
            ✓ Optimal: Zero performance anti-patterns or slow TTFB/DNS/compression violations detected.
          </div>`
            : `<table>
            <thead>
              <tr>
                <th style="width: 60px;">Severity</th>
                <th>Diagnostic Issue</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              ${insights.issues.slice(0, 6).map((i) => `
                <tr>
                  <td>
                    <span class="badge ${i.severity === 'high' ? 'badge-err' : i.severity === 'medium' ? 'badge-warn' : 'badge-info'}">
                      ${i.severity.toUpperCase()}
                    </span>
                  </td>
                  <td style="font-weight: 600; color: var(--text);">${escapeHtml(i.title)}</td>
                  <td style="color: var(--text-muted); font-size: 11.5px;">${escapeHtml(i.description)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>`
        }
      </div>

      <div class="card" style="margin-bottom: 24px;">
        <div class="card-title">
          <span>🔒 Security & Secret Exposure Audit</span>
          <span class="badge ${security.totalFindings === 0 ? 'badge-ok' : 'badge-err'}">
            ${security.totalFindings} exposed
          </span>
        </div>

        ${
          security.totalFindings === 0
            ? `<div style="color: var(--ok); font-size: 12px; padding: 12px 0;">
            ✓ Secure: No authorization tokens, sensitive session cookies, or API keys exposed in network captures.
          </div>`
            : `<div>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 10px;">
              Detected ${security.authHeadersCount} auth headers, ${security.cookiesCount} cookies, ${security.queryTokensCount} query tokens, and ${security.bodySecretsCount} body secrets. Most harmful first.
            </div>
            <table>
              <thead>
                <tr>
                  <th>Location</th>
                  <th>Key / Token Name</th>
                  <th>Value Snippet</th>
                </tr>
              </thead>
              <tbody>
                ${security.findings.slice(0, 5).map((f) => `
                  <tr>
                    <td><span class="badge ${f.severity === 'high' ? 'badge-err' : f.severity === 'medium' ? 'badge-warn' : 'badge-info'}">${escapeHtml(f.location)}</span></td>
                    <td class="mono" style="font-weight: 600;">${escapeHtml(f.name)}</td>
                    <td class="mono" style="color: var(--text-muted); font-size: 11px;">${escapeHtml(f.valueSnippet)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>`
        }
      </div>
    </div>
  `
}

function renderSlowestTable(slowest: NormalizedEntry[], streamingExcludedCount = 0): string {
  const maxTime = slowest.length ? Math.max(...slowest.map((s) => s.time), 1) : 1
  const streamingNote =
    streamingExcludedCount > 0
      ? ` (${streamingExcludedCount} persistent WebSocket/streaming socket${streamingExcludedCount > 1 ? 's' : ''} excluded)`
      : ''

  return `
    <div class="card">
      <div class="card-title">
        <span>🐢 Top 10 Slowest Endpoints</span>
        <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">Longest latency transactions${streamingNote}</span>
      </div>

      ${
        slowest.length === 0
          ? `<div style="color: var(--text-muted); font-size: 12px; padding: 12px 0;">
              No matching HTTP transactions found.
            </div>`
          : `<table>
        <thead>
          <tr>
            <th style="width: 55px;">Method</th>
            <th style="width: 55px;">Status</th>
            <th>URL Path</th>
            <th style="width: 90px;">Server TTFB</th>
            <th style="width: 80px;">Total Duration</th>
            <th style="width: 100px;">Latency Bar</th>
          </tr>
        </thead>
        <tbody>
          ${slowest.map((e) => {
            const ttfbPct = Math.min(100, Math.round((e.timings.wait / maxTime) * 100))
            const totalPct = Math.min(100, Math.round((e.time / maxTime) * 100))
            return `
              <tr>
                <td><span class="badge badge-neutral mono">${escapeHtml(e.method)}</span></td>
                <td><span class="badge ${e.status >= 400 ? 'badge-err' : 'badge-ok'} mono">${e.status}</span></td>
                <td class="mono" style="font-size: 11.5px; word-break: break-all;">
                  <span style="color: var(--text-muted);">${escapeHtml(displayHost(e.url))}</span>${escapeHtml(e.url.pathname)}
                </td>
                <td class="mono" style="color: var(--warn);">${formatMs(e.timings.wait)}</td>
                <td class="mono" style="font-weight: 700;">${formatMs(e.time)}</td>
                <td>
                  <div class="bar-track" title="TTFB: ${formatMs(e.timings.wait)} · Total: ${formatMs(e.time)}">
                    <div class="bar-segment" style="width: ${ttfbPct}%; background: var(--warn);"></div>
                    <div class="bar-segment" style="width: ${Math.max(0, totalPct - ttfbPct)}%; background: var(--accent);"></div>
                  </div>
                </td>
              </tr>
            `
          }).join('')}
        </tbody>
      </table>`
      }
    </div>
  `
}

function renderFooter(): string {
  return `
    <footer style="margin-top: 36px; padding-top: 16px; border-top: 1px solid var(--border); text-align: center; color: var(--text-muted); font-size: 11px;">
      <div>Generated by <strong>Analysor</strong> · Privacy-First Offline HTTP Archive Intelligence</div>
      <div style="margin-top: 4px; color: var(--text-faint);">All processing conducted locally in-memory. Zero data transmitted to external networks.</div>
    </footer>
  `
}

export function generateExecutiveReportHtml(
  active: HarFile,
  compare?: HarFile | null,
  options?: ExecutiveReportOptions,
): string {
  const filterDevNoise = options?.filterDevNoise ?? true
  const activeOrigin = detectPrimaryOrigin(active.har.entries)
  const activeNoiseCounts = countNoiseByType(active.har.entries, activeOrigin)
  const totalNoiseCount =
    activeNoiseCounts.dev_tooling +
    activeNoiseCounts.browser_noise +
    activeNoiseCounts.unrelated_loopback

  const activeEntries = filterDevNoise
    ? filterNoise(active.har.entries, {}, activeOrigin)
    : active.har.entries

  const stats = computeStats(activeEntries)
  const roi = computeRoi(activeEntries)
  const insights = analyzeHarPerformance(activeEntries)
  const security = scanHarForSecrets(activeEntries)
  const percentiles = calculatePercentiles(activeEntries)
  const httpEntries = activeEntries.filter((e) => !isStreamingOrWs(e))
  const candidateSlowest = httpEntries.length ? httpEntries : activeEntries
  const slowest = [...candidateSlowest].sort((a, b) => b.time - a.time).slice(0, 10)
  const streamingExcludedCount = activeEntries.length - httpEntries.length

  let compareStats: Stats | null = null
  if (compare) {
    const compareOrigin = detectPrimaryOrigin(compare.har.entries)
    const compareEntries = filterDevNoise
      ? filterNoise(compare.har.entries, {}, compareOrigin)
      : compare.har.entries
    compareStats = computeStats(compareEntries)
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Executive Performance Report - ${escapeHtml(active.name)}</title>
  <style>${renderStyles()}</style>
</head>
<body>
  <div class="container">
    ${renderHeader(active, filterDevNoise, totalNoiseCount, activeNoiseCounts)}
    ${renderExecutiveVerdict(insights, roi, stats, security, percentiles)}
    ${renderPillarsSection(insights)}
    ${renderKpiGrid(stats, percentiles, security, filterDevNoise, totalNoiseCount)}
    ${renderRoiSection(roi)}
    ${renderPercentilesSection(percentiles)}
    ${renderDistributionSection(stats)}
    ${compare && compareStats ? renderComparisonSection(active, compare, stats, compareStats) : ''}
    ${renderDiagnosticsAndSecurity(insights, security)}
    ${renderSlowestTable(slowest, streamingExcludedCount)}
    ${renderFooter()}
  </div>
</body>
</html>`
}

export function downloadExecutiveReport(
  active: HarFile,
  compare?: HarFile | null,
  options?: ExecutiveReportOptions,
) {
  const htmlStr = generateExecutiveReportHtml(active, compare, options)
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
