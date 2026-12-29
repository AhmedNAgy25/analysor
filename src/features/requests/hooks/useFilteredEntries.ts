import { useEffect, useMemo, useState } from 'react'
import { filterEntries, type FilterState } from '../../../shared/lib/filter'
import type { NormalizedEntry } from '../../../shared/types/har'
import { filterInSlices } from '../lib/filterInSlices'

/**
 * The entries that match the filter. A search reads every header and body, so it runs in
 * slices between keystrokes, and the last list stays until it is done. The other filters are
 * fast enough to run at once.
 */
export function useFilteredEntries(entries: NormalizedEntry[], filter: FilterState): NormalizedEntry[] {
  const [last, setLast] = useState<{
    entries: NormalizedEntry[]
    filter: FilterState
    matches: NormalizedEntry[]
  } | null>(null)
  const done = last?.entries === entries && last.filter === filter
  // Also when there is no list of these entries to show in the meantime.
  const atOnce = filter.q === '' || last?.entries !== entries
  const now = useMemo(() => (atOnce ? filterEntries(entries, filter) : null), [atOnce, entries, filter])

  useEffect(() => {
    if (done) return
    const keep = (matches: NormalizedEntry[]) => setLast({ entries, filter, matches })
    if (!now) return filterInSlices(entries, filter, keep)
    keep(now)
  }, [done, entries, filter, now])

  return now ?? last?.matches ?? []
}
