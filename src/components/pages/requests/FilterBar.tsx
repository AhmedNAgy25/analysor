import { useMemo } from 'react'
import { Zap } from 'lucide-react'
import type { NormalizedEntry } from '../../../lib/har'
import type { FilterState } from '../../../lib/stats'
import { DEFAULT_FILTER } from '../../../lib/stats'
import { exportFilteredHar } from '../../../lib/export'
import { useActiveHar } from '../../../store'
import { cx } from '../../../lib/cx'
import { Icon } from '../../shared/ui'
import { Select } from '../../shared/Select'

const STATUS_OPTIONS = [
  { value: '2', label: '2xx success' },
  { value: '3', label: '3xx redirect' },
  { value: '4', label: '4xx client error' },
  { value: '5', label: '5xx server error' },
  { value: '0', label: 'Failed (0)' },
]

const PROTOCOL_OPTIONS = [
  { value: 'h2', label: 'HTTP/2 (h2)' },
  { value: 'h3', label: 'HTTP/3 (h3)' },
  { value: 'http/1.1', label: 'HTTP/1.1' },
  { value: 'https', label: 'HTTPS' },
  { value: 'http', label: 'HTTP (insecure)' },
]

const CACHE_OPTIONS = [
  { value: 'hit', label: 'Cache Hit' },
  { value: 'miss', label: 'Cache Miss' },
  { value: '304', label: '304 Not Modified' },
]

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

export function FilterBar({
  entries,
  filter,
  onChange,
  resultCount,
}: {
  entries: NormalizedEntry[]
  filter: FilterState
  onChange: (f: FilterState) => void
  resultCount: number
}) {
  const activeHar = useActiveHar()
  const domains = useMemo(() => [...new Set(entries.map((e) => e.url.host))].sort(), [entries])
  const methods = useMemo(() => [...new Set(entries.map((e) => e.method))].sort(), [entries])
  const types = useMemo(
    () => [...new Set(entries.map((e) => e.resourceType))].sort(),
    [entries],
  )
  const initiators = useMemo(
    () => [...new Set(entries.map((e) => e.initiatorType || 'unknown'))].sort(),
    [entries],
  )

  const methodOptions = useMemo(() => methods.map((m) => ({ value: m, label: m })), [methods])
  const typeOptions = useMemo(() => types.map((t) => ({ value: t, label: t })), [types])
  const domainOptions = useMemo(() => domains.map((d) => ({ value: d, label: d })), [domains])
  const initiatorOptions = useMemo(
    () => initiators.map((i) => ({ value: i, label: i })),
    [initiators],
  )

  const hasActiveFilters =
    filter.q !== '' ||
    filter.status !== '' ||
    filter.method !== '' ||
    filter.type !== '' ||
    filter.domain !== '' ||
    filter.initiator !== '' ||
    filter.protocol !== '' ||
    filter.cacheStatus !== '' ||
    filter.minBytes !== '' ||
    filter.maxTimeMs !== '' ||
    filter.minTtfbMs !== '' ||
    filter.hasBody ||
    filter.hasCookies ||
    filter.errorsOnly

  return (
    <div className="flex flex-col gap-1.5 border-b border-border bg-surface px-2 py-1.5 shrink-0 select-none">
      {/* Top Row: Preset Category Pills & Counter */}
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
          {resultCount.toLocaleString()} / {entries.length.toLocaleString()} requests
        </span>
      </div>

      {/* Main Filter Controls Row */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-1.5 w-full">
        <div className="relative flex items-center w-full sm:w-auto shrink-0">
          <Icon name="search" className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-text-faint z-10" />
          <input
            id="request-search"
            type="text"
            value={filter.q}
            onChange={(e) => onChange({ ...filter, q: e.target.value })}
            placeholder="Search URL, headers, query, body…  (quotes = exact)"
            aria-label="Search requests"
            className="field w-full sm:w-[260px] pl-7 pr-2 font-mono text-text placeholder:text-text-faint"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide w-full pb-1 sm:pb-0 sm:w-auto sm:overflow-visible sm:flex-wrap">
          <Select
          value={filter.status}
          onChange={(status) => onChange({ ...filter, status })}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
          aria-label="Filter by status"
          className="w-[115px]"
        />

        <Select
          value={filter.method}
          onChange={(method) => onChange({ ...filter, method })}
          options={methodOptions}
          placeholder="All methods"
          aria-label="Filter by method"
          className="w-[110px]"
        />

        <Select
          value={filter.type}
          onChange={(type) => onChange({ ...filter, type })}
          options={typeOptions}
          placeholder="All types"
          aria-label="Filter by resource type"
          className="w-[110px]"
        />

        <Select
          value={filter.domain}
          onChange={(domain) => onChange({ ...filter, domain })}
          options={domainOptions}
          placeholder="All domains"
          aria-label="Filter by domain"
          className="w-[125px]"
        />

        <Select
          value={filter.initiator}
          onChange={(initiator) => onChange({ ...filter, initiator })}
          options={initiatorOptions}
          placeholder="All initiators"
          aria-label="Filter by initiator"
          className="w-[120px]"
        />

        <Select
          value={filter.protocol}
          onChange={(protocol) => onChange({ ...filter, protocol })}
          options={PROTOCOL_OPTIONS}
          placeholder="All protocols"
          aria-label="Filter by protocol"
          className="w-[115px]"
        />

        <Select
          value={filter.cacheStatus}
          onChange={(cacheStatus) => onChange({ ...filter, cacheStatus })}
          options={CACHE_OPTIONS}
          placeholder="All cache"
          aria-label="Filter by cache status"
          className="w-[115px]"
        />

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

        {hasActiveFilters && (
          <div className="sm:ml-auto flex items-center gap-1 shrink-0">
            {activeHar && (
              <button
                type="button"
                onClick={() => exportFilteredHar(entries, activeHar.name)}
                className="btn-sm hover:border-accent/60 hover:text-accent text-text font-semibold flex items-center gap-1 cursor-pointer"
                title="Download filtered HAR capture"
              >
                <Zap className="h-3 w-3 text-accent" /> Export Filtered HAR ({entries.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_FILTER })}
              className="btn-sm hover:border-err/60 hover:text-err text-text-faint cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
