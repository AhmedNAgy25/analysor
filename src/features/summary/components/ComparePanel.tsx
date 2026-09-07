import type { HarFile } from '../../../store'
import { formatBytes, formatMs, formatRelative } from '../../../shared/lib/format'
import { cx } from '../../../shared/lib/cx'

const delta = (x: number, y: number) => {
  const d = x - y
  const sign = d > 0 ? '+' : d < 0 ? '' : ''
  return `${sign}${d.toLocaleString()}`
}

const pct = (x: number, y: number) => (y === 0 ? '' : `(${((x / y - 1) * 100).toFixed(1)}%)`)

export function ComparePanel({ a, b }: { a: HarFile; b: HarFile }) {
  const sa = a.stats
  const sb = b.stats

  const rows: { label: string; av: string; bv: string; aColor?: string }[] = [
    { label: 'Requests', av: sa.total.toLocaleString(), bv: sb.total.toLocaleString() },
    { label: 'Transferred', av: formatBytes(sa.totalBytes), bv: formatBytes(sb.totalBytes) },
    { label: 'Total time', av: formatRelative(sa.totalTime), bv: formatRelative(sb.totalTime) },
    { label: 'Avg latency', av: formatMs(sa.avgTime, 1), bv: formatMs(sb.avgTime, 1) },
    { label: 'Max latency', av: formatMs(sa.maxTime), bv: formatMs(sb.maxTime) },
    { label: 'Failed', av: sa.errCount.toLocaleString(), bv: sb.errCount.toLocaleString(), aColor: sa.errCount > sb.errCount ? 'text-err' : 'text-ok' },
  ]

  const pctOf = (label: string) =>
    pct(
      label === 'Total time' ? sa.totalTime : label === 'Avg latency' ? sa.avgTime : sa.maxTime,
      label === 'Total time' ? sb.totalTime : label === 'Avg latency' ? sb.avgTime : sb.maxTime,
    )

  const deltaOf = (label: string) =>
    label === 'Requests'
      ? delta(sa.total, sb.total)
      : label === 'Transferred'
        ? formatBytes(sa.totalBytes - sb.totalBytes)
        : delta(sa.errCount, sb.errCount)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 px-2 pt-1.5">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-warn">
          Compare: {a.name} vs {b.name}
        </h3>
        <span className="text-[10px] text-text-faint font-mono">
          Δ {delta(sa.total, sb.total)} req · {delta(sa.totalBytes, sb.totalBytes)} B
        </span>
      </div>
      <table className="mx-2 w-[calc(100%-16px)] border-collapse font-mono text-[10.5px]">
        <thead>
          <tr className="text-left text-text-faint">
            <th className="py-0.5 pr-2 font-medium">Metric</th>
            <th className="py-0.5 pr-2 font-medium text-text">{a.name}</th>
            <th className="py-0.5 font-medium text-text">{b.name}</th>
            <th className="py-0.5 pl-2 font-medium">Δ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-border/60">
              <td className="py-0.5 pr-2 text-text-dim">{r.label}</td>
              <td className={cx('py-0.5 pr-2 text-text', r.aColor)}>{r.av}</td>
              <td className="py-0.5 pr-2 text-text">{r.bv}</td>
              <td className="py-0.5 pl-2 text-text-dim">
                {r.label === 'Failed' ? deltaOf(r.label) : pctOf(r.label)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
