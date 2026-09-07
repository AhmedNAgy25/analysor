import type { FilterState } from '../../../../shared/lib/filter'

interface NumericFiltersProps {
  filter: FilterState
  onChange: (f: FilterState) => void
}

export function NumericFilters({ filter, onChange }: NumericFiltersProps) {
  return (
    <>
      <div className="flex h-7 items-center gap-1 text-[11px] text-text-dim font-mono">
        <span className="text-[11px] text-text-faint select-none">TTFB</span>
        <input
          type="number"
          min={0}
          value={filter.minTtfbMs}
          onChange={(e) => onChange({ ...filter, minTtfbMs: e.target.value })}
          aria-label="Minimum TTFB in ms"
          className="field w-[60px] font-mono text-text"
          placeholder="ms"
        />
      </div>

      <div className="flex h-7 items-center gap-1 text-[11px] text-text-dim font-mono">
        <span className="text-[11px] text-text-faint select-none">Min size</span>
        <input
          type="number"
          min={0}
          value={filter.minBytes}
          onChange={(e) => onChange({ ...filter, minBytes: e.target.value })}
          aria-label="Minimum size in bytes"
          className="field w-[68px] font-mono text-text"
          placeholder="bytes"
        />
      </div>

      <div className="flex h-7 items-center gap-1 text-[11px] text-text-dim font-mono">
        <span className="text-[11px] text-text-faint select-none">Max time</span>
        <input
          type="number"
          min={0}
          value={filter.maxTimeMs}
          onChange={(e) => onChange({ ...filter, maxTimeMs: e.target.value })}
          aria-label="Maximum time in ms"
          className="field w-[62px] font-mono text-text"
          placeholder="ms"
        />
      </div>
    </>
  )
}
