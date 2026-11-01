import type { SortKey } from './requests'

export interface ColumnDef {
  id: string
  label: string
  defaultWidth: number  // px
  minWidth: number      // px
  maxWidth: number      // px (ignored for the flexible Resource column)
  sortKey?: SortKey     // SortKey if sortable
  hideable: boolean     // false for '#' column
}

/** The column that absorbs leftover space; every other visible column has a fixed width. */
export const FLEX_COLUMN = 'resource'

export const COLUMNS: ColumnDef[] = [
  { id: 'index',    label: '#',        defaultWidth: 36,  minWidth: 36,  maxWidth: 80,  sortKey: 'index',  hideable: false },
  { id: 'method',   label: 'Method',   defaultWidth: 58,  minWidth: 44,  maxWidth: 120, sortKey: 'method', hideable: true },
  { id: 'status',   label: 'Status',   defaultWidth: 48,  minWidth: 40,  maxWidth: 120, sortKey: 'status', hideable: true },
  { id: 'resource', label: 'Resource', defaultWidth: 0,   minWidth: 160, maxWidth: 0,   sortKey: 'host',   hideable: true }, // flex
  { id: 'size',     label: 'Size',     defaultWidth: 64,  minWidth: 50,  maxWidth: 160, sortKey: 'size',   hideable: true },
  { id: 'time',     label: 'Time',     defaultWidth: 62,  minWidth: 50,  maxWidth: 160, sortKey: 'time',   hideable: true },
  { id: 'timeline', label: 'Timeline', defaultWidth: 150, minWidth: 80,  maxWidth: 800, hideable: true },
]

export function getColumn(id: string): ColumnDef | undefined {
  return COLUMNS.find((c) => c.id === id)
}

/** CSS custom property that carries a column's live width while it is being dragged. */
export function columnVar(id: string): string {
  return `--col-${id}`
}

/** A stored width clamped to the column's own min/max (stale preferences are corrected here). */
export function columnWidth(id: string, widths: Record<string, number>): number {
  const col = getColumn(id)
  if (!col) return 0
  const w = widths[id] ?? col.defaultWidth
  return Math.min(col.maxWidth, Math.max(col.minWidth, w))
}

export function buildGridTemplate(visible: string[], widths: Record<string, number>): string {
  return visible
    .filter((id) => getColumn(id))
    .map((id) => {
      if (id === FLEX_COLUMN) return `minmax(${getColumn(id)!.minWidth}px, 1fr)`
      return `var(${columnVar(id)}, ${columnWidth(id, widths)}px)`
    })
    .join(' ')
}

/**
 * Which edge of a column carries its resize handle. Columns right of the
 * flexible column are pinned to the right edge, so growing them moves their
 * LEFT border: the handle goes there so the border under the pointer follows it.
 */
export function resizeEdge(visible: string[], id: string): 'left' | 'right' {
  const flexAt = visible.indexOf(FLEX_COLUMN)
  return flexAt !== -1 && visible.indexOf(id) > flexAt ? 'left' : 'right'
}

/**
 * Largest width a column may take without squeezing the flexible column below
 * its minimum or overflowing the table. `gridWidth` is the header grid's
 * content width in px.
 */
export function maxWidthFor(id: string, visible: string[], widths: Record<string, number>, gridWidth: number): number {
  const col = getColumn(id)
  if (!col) return 0
  const others = visible
    .filter((v) => v !== id)
    .reduce((sum, v) => sum + (v === FLEX_COLUMN ? getColumn(v)!.minWidth : columnWidth(v, widths)), 0)
  return Math.max(col.minWidth, Math.min(col.maxWidth, Math.floor(gridWidth - others)))
}

/**
 * New width for a drag of `deltaPx` (pointer movement, positive = right).
 * A left-edge handle grows the column when dragged left.
 */
export function resizedWidth(startWidth: number, deltaPx: number, edge: 'left' | 'right', min: number, max: number): number {
  const raw = edge === 'right' ? startWidth + deltaPx : startWidth - deltaPx
  return Math.round(Math.min(max, Math.max(min, raw)))
}
