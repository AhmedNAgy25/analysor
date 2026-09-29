import { cx } from '../../../../shared/lib/cx'
import type { FilterState } from '../../../../shared/lib/filter'

const CATEGORY_PRESETS = [
  { id: '', label: 'All' },
  { id: 'fetch/xhr', label: 'Fetch/XHR' },
  { id: 'script', label: 'JS' },
  { id: 'stylesheet', label: 'CSS' },
  { id: 'image', label: 'Img' },
  { id: 'media', label: 'Media' },
  { id: 'font', label: 'Font' },
  { id: 'document', label: 'Doc' },
  { id: 'other', label: 'Other' },
]

interface PresetPillsProps {
  filter: FilterState
  onChange: (f: FilterState) => void
  resultCount: number
  totalCount: number
  roiMode?: boolean
  onToggleRoi?: () => void
  filterDevNoise?: boolean
  onToggleDevNoise?: () => void
  noiseCount?: number
}

export function PresetPills({
  filter,
  onChange,
  resultCount,
  totalCount,
  roiMode,
  onToggleRoi,
  filterDevNoise,
  onToggleDevNoise,
  noiseCount,
}: PresetPillsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
        {onToggleRoi && (
          <button
            type="button"
            onClick={onToggleRoi}
            className={cx(
              'h-6 rounded px-2 text-[11px] font-semibold transition-colors select-none whitespace-nowrap cursor-pointer flex items-center gap-1',
              roiMode
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-sm'
                : 'bg-surface-2 text-text-dim hover:bg-surface-3 hover:text-text border border-transparent',
            )}
            title="Hunt big bottleneck requests (ROI Mode)"
          >
            <span>⚡</span> High ROI
          </button>
        )}
        {onToggleDevNoise && noiseCount != null && noiseCount > 0 && (
          <button
            type="button"
            onClick={onToggleDevNoise}
            className={cx(
              'h-6 rounded px-2 text-[11px] font-semibold transition-colors select-none whitespace-nowrap cursor-pointer flex items-center gap-1',
              filterDevNoise
                ? 'bg-accent/15 text-accent border border-accent/40 shadow-xs'
                : 'bg-warn/15 text-warn border border-warn/40',
            )}
            title={
              filterDevNoise
                ? `Showing clean requests (${noiseCount} dev noise items filtered). Click to show all.`
                : `Showing all requests (including ${noiseCount} dev noise items). Click to filter dev noise.`
            }
          >
            <span>{filterDevNoise ? '⚡' : '⚠️'}</span>
            {filterDevNoise ? `Clean (${noiseCount} hidden)` : 'All Noise Shown'}
          </button>
        )}
        {CATEGORY_PRESETS.map((preset) => {
          const isActive = filter.type.toLowerCase() === preset.id.toLowerCase()
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...filter, type: preset.id })}
              className={cx(
                'h-6 rounded px-2 text-[11px] font-medium transition-colors select-none whitespace-nowrap cursor-pointer',
                isActive
                  ? 'bg-accent/15 text-accent border border-accent/40 font-semibold'
                  : 'bg-surface-2 text-text-dim hover:bg-surface-3 hover:text-text border border-transparent',
              )}
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <span className="ml-auto pr-1 text-[10.5px] font-mono text-text-faint whitespace-nowrap">
        {resultCount.toLocaleString()} / {totalCount.toLocaleString()} requests
      </span>
    </div>
  )
}
