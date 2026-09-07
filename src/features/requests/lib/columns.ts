import type { SortKey } from './requests'

export interface ColumnDef {
  id: string
  label: string
  defaultWidth: number  // px
  minWidth: number      // px
  sortKey?: SortKey     // SortKey if sortable
  hideable: boolean     // false for '#' column
}

export const COLUMNS: ColumnDef[] = [
  { id: 'index',    label: '#',        defaultWidth: 36,  minWidth: 36,  sortKey: 'index',  hideable: false },
  { id: 'method',   label: 'Method',   defaultWidth: 58,  minWidth: 44,  sortKey: 'method', hideable: true },
  { id: 'status',   label: 'Status',   defaultWidth: 48,  minWidth: 40,  sortKey: 'status', hideable: true },
  { id: 'resource', label: 'Resource', defaultWidth: 0,   minWidth: 160, sortKey: 'host',   hideable: true }, // flex
  { id: 'size',     label: 'Size',     defaultWidth: 64,  minWidth: 50,  sortKey: 'size',   hideable: true },
  { id: 'time',     label: 'Time',     defaultWidth: 62,  minWidth: 50,  sortKey: 'time',   hideable: true },
  { id: 'timeline', label: 'Timeline', defaultWidth: 150, minWidth: 80,  hideable: true },
]

export function buildGridTemplate(
  visible: string[],
  widths: Record<string, number>
): string {
  return visible.map((id) => {
    const col = COLUMNS.find((c) => c.id === id)!
    if (id === 'resource') return 'minmax(160px, 1fr)' // flex column
    const w = widths[id] ?? col.defaultWidth
    return `${w}px`
  }).join(' ')
}
