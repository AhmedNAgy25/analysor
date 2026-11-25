import type { NormalizedEntry } from '../../../shared/types/har'
import { displayHost } from '../../../shared/lib/url.js'

export type SortKey = 'index' | 'method' | 'status' | 'host' | 'size' | 'time'

export interface RequestsColumn {
  key: SortKey
  label: string
  sortable: boolean
  headerClass?: string
}

export const REQUESTS_GRID =
  'grid-cols-[36px_58px_48px_minmax(160px,1fr)_64px_62px_150px]'

export const REQUESTS_COLUMNS: RequestsColumn[] = [
  { key: 'index', label: '#', sortable: false },
  { key: 'method', label: 'Method', sortable: true },
  { key: 'status', label: 'Status', sortable: true, headerClass: 'justify-center' },
  { key: 'host', label: 'Resource', sortable: true, headerClass: 'justify-start text-left px-0.5' },
  { key: 'size', label: 'Size', sortable: true, headerClass: 'justify-end' },
  { key: 'time', label: 'Time', sortable: true, headerClass: 'justify-end' },
]

export function sortEntries(
  entries: NormalizedEntry[],
  key: SortKey,
  dir: 1 | -1,
): NormalizedEntry[] {
  const sorted = [...entries]
  const cmp = (a: number, b: number) => (a - b) * dir
  switch (key) {
    case 'method':
      sorted.sort((a, b) => a.method.localeCompare(b.method) * dir)
      break
    case 'status':
      sorted.sort((a, b) => cmp(a.status, b.status))
      break
    case 'host':
      sorted.sort((a, b) =>
        (displayHost(a.url) + a.url.pathname).localeCompare(displayHost(b.url) + b.url.pathname) * dir,
      )
      break
    case 'size':
      sorted.sort((a, b) => cmp(a.transferSize, b.transferSize))
      break
    case 'time':
      sorted.sort((a, b) => cmp(a.time, b.time))
      break
    default:
      sorted.sort((a, b) => cmp(a.index, b.index))
  }
  return sorted
}
