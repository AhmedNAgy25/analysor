import { TIMING_SEGMENTS } from '../lib/timings'

/** What the colors of the bars mean. */
export function TimingLegend() {
  return (
    <ul
      aria-label="Bar colors"
      className="flex shrink-0 flex-wrap gap-x-3 gap-y-0.5 border-b border-border bg-surface px-2 py-1"
    >
      {TIMING_SEGMENTS.map((s) => (
        <li key={s.key} className="flex items-center gap-1 font-mono text-[10.5px] text-text-dim">
          <span aria-hidden className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  )
}
