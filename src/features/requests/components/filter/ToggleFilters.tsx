import { cx } from '../../../../shared/lib/cx'
import type { FilterState } from '../../../../shared/lib/filter'

interface ToggleFiltersProps {
  filter: FilterState
  onChange: (f: FilterState) => void
}

export function ToggleFilters({ filter, onChange }: ToggleFiltersProps) {
  return (
    <>
      <button
        type="button"
        aria-pressed={filter.hasBody}
        onClick={() => onChange({ ...filter, hasBody: !filter.hasBody })}
        className={cx(
          'btn-sm cursor-pointer transition-colors',
          filter.hasBody
            ? 'border-accent/60 bg-accent/10 text-accent font-semibold'
            : 'text-text-dim hover:text-text',
        )}
      >
        Has body
      </button>

      <button
        type="button"
        aria-pressed={filter.hasCookies}
        onClick={() => onChange({ ...filter, hasCookies: !filter.hasCookies })}
        className={cx(
          'btn-sm cursor-pointer transition-colors',
          filter.hasCookies
            ? 'border-purple/60 bg-purple/10 text-purple font-semibold'
            : 'text-text-dim hover:text-text',
        )}
      >
        Cookies
      </button>

      <button
        type="button"
        aria-pressed={filter.errorsOnly}
        onClick={() => onChange({ ...filter, errorsOnly: !filter.errorsOnly })}
        className={cx(
          'btn-sm cursor-pointer transition-colors',
          filter.errorsOnly
            ? 'border-err/60 bg-err/10 text-err font-semibold'
            : 'text-text-dim hover:text-text',
        )}
      >
        <span className={cx('mr-1.5 h-1.5 w-1.5 rounded-full', filter.errorsOnly ? 'bg-err' : 'bg-text-faint')} />
        Errors only
      </button>
    </>
  )
}
