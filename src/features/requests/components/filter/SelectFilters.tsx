import { useMemo } from 'react'
import type { NormalizedEntry } from '../../../../shared/types/har'
import type { FilterState } from '../../../../shared/lib/filter'
import { displayHost } from '../../../../shared/lib/url'
import { Select } from '../../../../shared/ui/Select'

const STATUS_OPTIONS = [
  { value: '2', label: '2xx success' },
  { value: '3', label: '3xx redirect' },
  { value: '4', label: '4xx client error' },
  { value: '5', label: '5xx server error' },
  { value: '0', label: 'No response' },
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

interface SelectFiltersProps {
  entries: NormalizedEntry[]
  filter: FilterState
  onChange: (f: FilterState) => void
  pages?: { id: string; title: string }[]
}

export function SelectFilters({ entries, filter, onChange, pages }: SelectFiltersProps) {
  const domains = useMemo(() => [...new Set(entries.map((e) => displayHost(e.url)))].sort(), [entries])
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
  const pageOptions = useMemo(
    () => (pages ?? []).map((p) => ({ value: p.id, label: p.title || p.id })),
    [pages],
  )

  return (
    <>
      {pages && pages.length > 1 && (
        <Select
          value={filter.pageRef}
          onChange={(pageRef) => onChange({ ...filter, pageRef })}
          options={pageOptions}
          placeholder="All pages"
          aria-label="Filter by page"
          className="w-[130px]"
        />
      )}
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
    </>
  )
}
