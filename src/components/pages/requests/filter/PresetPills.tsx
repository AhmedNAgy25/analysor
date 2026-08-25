import { cx } from '../../../../lib/cx'
import type { FilterState } from '../../../../lib/stats'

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
}

export function PresetPills({ filter, onChange, resultCount, totalCount }: PresetPillsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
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
