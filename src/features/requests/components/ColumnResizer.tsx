import { useRef } from 'react'
import { useStore } from '../../../store'
import { cx } from '../../../shared/lib/cx'
import { columnVar, columnWidth, getColumn, maxWidthFor, resizedWidth } from '../lib/columns'

const KEY_STEP = 10

interface Props {
  id: string
  edge: 'left' | 'right'
  visibleColumns: string[]
}

interface Drag {
  pointerId: number
  startX: number
  startWidth: number
  max: number
  root: HTMLElement
  width: number
}

/** The header grid's content width, used to keep the table from overflowing. */
function gridContentWidth(handle: HTMLElement): number {
  const grid = handle.closest<HTMLElement>('[data-col-grid]')
  if (!grid) return Number.POSITIVE_INFINITY
  const style = getComputedStyle(grid)
  return grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
}

/**
 * Drag handle on one column border. While dragging, the live width is written
 * to a CSS variable on the requests panel (no React re-render, no storage
 * write); the store and saved preferences are updated once on release.
 */
export function ColumnResizer({ id, edge, visibleColumns }: Props) {
  const columnWidths = useStore((s) => s.columnWidths)
  const setColumnWidth = useStore((s) => s.setColumnWidth)
  const drag = useRef<Drag | null>(null)
  const col = getColumn(id)
  if (!col) return null
  const current = columnWidth(id, columnWidths)

  const limits = (el: HTMLElement) => ({ min: col.minWidth, max: maxWidthFor(id, visibleColumns, columnWidths, gridContentWidth(el)) })

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const root = e.currentTarget.closest<HTMLElement>('[data-col-root]')
    if (!root) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointerId: e.pointerId, startX: e.clientX, startWidth: current, max: limits(e.currentTarget).max, root, width: current }
    document.body.classList.add('col-resizing')
  }

  const track = (d: Drag, clientX: number) => {
    d.width = resizedWidth(d.startWidth, clientX - d.startX, edge, col.minWidth, d.max)
    d.root.style.setProperty(columnVar(id), `${d.width}px`)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    track(d, e.clientX)
    // A mouse move with no button held means the release was missed: finish the drag.
    if (e.pointerType === 'mouse' && e.buttons === 0) endDrag(e)
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    // Use the release position too, so a fast flick never loses its last step.
    if (e.type === 'pointerup') track(d, e.clientX)
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    document.body.classList.remove('col-resizing')
    d.root.style.removeProperty(columnVar(id))
    if (d.width !== d.startWidth) setColumnWidth(id, d.width)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const { min, max } = limits(e.currentTarget)
    const delta = e.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP
    setColumnWidth(id, resizedWidth(current, delta, edge, min, max))
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${col.label} column`}
      aria-valuenow={current}
      aria-valuemin={col.minWidth}
      aria-valuemax={col.maxWidth}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      className={cx(
        'absolute top-0 bottom-0 z-10 w-2 cursor-col-resize touch-none select-none',
        'hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none',
        edge === 'right' ? 'right-0 -mr-1' : 'left-0 -ml-1',
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation()
        setColumnWidth(id, col.defaultWidth)
      }}
    />
  )
}
