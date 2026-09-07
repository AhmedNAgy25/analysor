import type { Stats } from '../lib/stats'
import { formatBytes, formatMs, formatRelative } from '../../../shared/lib/format'
import { StatCard } from '../../../shared/ui/ui'

export function MetricCards({ stats }: { stats: Stats }) {
  const cards: { label: string; value: string; sub?: string }[] = [
    { label: 'Requests', value: stats.total.toLocaleString() },
    { label: 'Transferred', value: formatBytes(stats.totalBytes) },
    { label: 'Total time', value: formatRelative(stats.totalTime), sub: 'sum of all entries' },
    { label: 'Avg latency', value: formatMs(stats.avgTime, 1) },
    { label: 'Max latency', value: formatMs(stats.maxTime), sub: `${formatMs(stats.medianTime, 1)} median` },
    { label: 'Failed', value: stats.errCount.toLocaleString(), sub: `${stats.okCount} succeeded` },
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2 lg:grid-cols-6">
      {cards.map((c) => (
        <StatCard key={c.label} label={c.label} value={c.value} sub={c.sub} />
      ))}
    </div>
  )
}
