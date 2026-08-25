import { BarChart3, CheckCircle2 } from 'lucide-react'
import { jumpToFilter, loadFiles, selectEntry, useActiveHar, useCompareHar } from '../../../store'
import { formatClock, formatRelative, formatBytes, formatMs } from '../../../lib/format'
import { analyzeHarPerformance } from '../../../lib/insights'
import { downloadExecutiveReport } from '../../../lib/report'
import { Empty, Icon } from '../../shared/ui'
import { UploadButton } from '../../shared/UploadButton'
import { RowList } from '../../shared/RowList'
import { ComparePanel } from './ComparePanel'
import { Breakout } from './Breakout'
import { MetricCards } from './MetricCards'
import { cx } from '../../../lib/cx'

export function SummaryView() {
  const active = useActiveHar()
  const compare = useCompareHar()

  if (!active) {
    return (
      <Empty message="Load a HAR file to see the summary">
        <UploadButton label="Add HAR file" onSelect={loadFiles} />
      </Empty>
    )
  }
  const { stats, har } = active
  const insights = analyzeHarPerformance(active.har.entries)

  const jump = (group: string, key: string) => {
    switch (group) {
      case 'status':
        jumpToFilter({ status: key === '0' ? '0' : key[0] })
        break
      case 'method':
        jumpToFilter({ method: key === '(none)' ? '' : key })
        break
      case 'domain':
        jumpToFilter({ domain: key === '(none)' ? '' : key })
        break
      case 'type':
      case 'mime':
        jumpToFilter({ type: key === '(none)' ? '' : key })
        break
      default:
        jumpToFilter({ initiator: key === 'unknown' ? '' : key })
    }
  }

  return (
    <div role="tabpanel" id="tabpanel-summary" aria-labelledby="tab-summary" className="flex h-full flex-col overflow-y-auto">
      {/* Executive Actions & Performance Score Bar */}
      <div className="flex flex-wrap items-center justify-between border-b border-border bg-surface-2 px-3 py-2 shrink-0 gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={cx(
              'rounded-md px-2 py-0.5 font-mono text-xs font-bold border',
              insights.score >= 80
                ? 'bg-ok/15 text-ok border-ok/30'
                : insights.score >= 50
                  ? 'bg-warn/15 text-warn border-warn/30'
                  : 'bg-err/15 text-err border-err/30',
            )}
          >
            Score: {insights.score}/100
          </span>

          <span className="text-xs text-text-dim">
            {insights.totalIssues > 0 ? (
              <span>
                <strong className="text-text">{insights.totalIssues}</strong> performance issue(s) detected ({insights.ttfbIssuesCount} slow TTFB, {insights.uncompressedCount} uncompressed)
              </span>
            ) : (
              <span className="flex items-center gap-1 text-ok">
                <CheckCircle2 className="h-3.5 w-3.5 text-ok" /> No major network bottlenecks found
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadExecutiveReport(active, compare)}
            className="btn-sm-accent h-7 px-3 text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1.5"
          >
            <BarChart3 className="h-3.5 w-3.5" /> Executive Report
          </button>
        </div>
      </div>

      <MetricCards stats={stats} />

      {compare && compare.id !== active.id && (
        <div className="px-2 pb-1.5">
          <ComparePanel a={active} b={compare} />
        </div>
      )}

      <div className="flex items-center gap-2 border-y border-border bg-surface-2 px-2 py-1">
        <span className="text-[10.5px] text-text-faint font-mono">
          {har.pages.length} page(s) · {formatClock(har.startTime)} → {formatClock(har.endTime)} ·{' '}
          {formatRelative(har.endTime - startTimeHelper(har))} capture
        </span>
        {har.pages[0] && (
          <span className="truncate text-[10.5px] text-text-dim" title={har.pages[0].title}>
            {har.pages[0].title}
          </span>
        )}
        {stats.failed.length > 0 && (
          <span className="ml-auto flex items-center gap-1 text-[10.5px] text-err">
            <Icon name="info" className="h-3 w-3" />
            {stats.failed.length} request(s) failed
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-1.5 p-2 md:grid-cols-2 xl:grid-cols-3">
        <Breakout title="By status" stats={stats} group="status" onJump={(k) => jump('status', k)} />
        <Breakout title="By method" stats={stats} group="method" onJump={(k) => jump('method', k)} />
        <Breakout title="By domain" stats={stats} group="domain" onJump={(k) => jump('domain', k)} />
        <Breakout title="By resource type" stats={stats} group="type" onJump={(k) => jump('type', k)} />
        <Breakout title="By initiator" stats={stats} group="initiator" onJump={(k) => jump('initiator', k)} />
        <Breakout title="By MIME type" stats={stats} group="mime" onJump={(k) => jump('mime', k)} />
      </div>

      <div className="grid grid-cols-1 gap-0 border-t border-border md:grid-cols-2 md:divide-x divide-y md:divide-y-0 divide-border">
        <RowList
          title="Slowest requests"
          entries={stats.slowest}
          render={(e) => formatMs(e.time)}
          onSelect={selectEntry}
        />
        <RowList
          title="Largest responses"
          entries={stats.largest}
          render={(e) => formatBytes(e.transferSize)}
          onSelect={selectEntry}
        />
      </div>

      {stats.failed.length > 0 && (
        <div className="border-t border-border">
          <RowList
            title="Failed requests"
            entries={stats.failed}
            render={(e) => (e.error ? e.error : `${e.status} ${e.statusText}`)}
            onSelect={selectEntry}
          />
        </div>
      )}
      <div className="h-2" />
    </div>
  )
}

function startTimeHelper(har: { startTime: number }): number {
  return har.startTime
}
