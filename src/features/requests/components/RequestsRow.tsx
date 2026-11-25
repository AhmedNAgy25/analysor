import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import type { RoiTarget } from '../../summary'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url'
import { cx } from '../../../shared/lib/cx'
import { typeColor, statusColor } from '../../../shared/lib/colors'
import { Icon, MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { TimingBar } from '../../../shared/ui/TimingBar'
import { EntryDetail } from '../../detail'

const ANIM_MS = 200

interface RequestsRowProps {
  e: NormalizedEntry
  roiTarget?: RoiTarget
  isExpanded: boolean
  isHovered: boolean
  isCursor: boolean
  onOpen: (index: number) => void
  onHoverEnter: (index: number) => void
  onHoverLeave: () => void
  visibleColumns: string[]
  gridTemplate: string
}

export const RequestsRow = memo(function RequestsRow({
  e,
  roiTarget,
  isExpanded,
  isHovered,
  isCursor,
  onOpen,
  onHoverEnter,
  onHoverLeave,
  visibleColumns,
  gridTemplate,
}: RequestsRowProps) {
  const [mounted, setMounted] = useState(isExpanded)
  const [localOpen, setLocalOpen] = useState(isExpanded)
  const wrapRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (isExpanded) {
      setMounted(true)
      const raf = requestAnimationFrame(() => {
        if (wrapRef.current) void wrapRef.current.offsetHeight
        setLocalOpen(true)
      })
      return () => cancelAnimationFrame(raf)
    }
    setLocalOpen(false)
    const t = window.setTimeout(() => setMounted(false), ANIM_MS + 40)
    return () => clearTimeout(t)
  }, [isExpanded])

  return (
    <>
      <div
        className={cx(
          `grid cursor-pointer items-center gap-0 border-b px-1 py-1 hover:bg-surface-2 pr-6`,
          isExpanded ? 'border-accent-dim bg-surface-2 border-t' : 'border-border/50 bg-surface',
          e.status >= 400 || e.error ? 'bg-err/6' : '',
          isHovered && 'bg-accent-dim/10',
          isCursor && 'ring-1 ring-inset ring-accent/60',
        )}
        style={{ gridTemplateColumns: gridTemplate }}
        onClick={() => onOpen(e.index)}
        onMouseEnter={() => onHoverEnter(e.index)}
        onMouseLeave={onHoverLeave}
        title={e.url.full}
      >
        {visibleColumns.includes('index') && (
          <span className="flex items-center justify-end pr-1 text-right font-mono text-[9.5px] text-text-faint">
            <Icon
              name="chevron-right"
              className={cx(
                'mr-0.5 h-2.5 w-2.5 shrink-0 transition-transform duration-200',
                isExpanded && 'rotate-90',
              )}
            />
            {e.index + 1}
          </span>
        )}
        {visibleColumns.includes('method') && (
          <span className="flex items-center">
            <MethodBadge method={e.method} />
          </span>
        )}
        {visibleColumns.includes('status') && (
          <span className="flex justify-center">
            <StatusBadge status={e.status} />
          </span>
        )}
        {visibleColumns.includes('resource') && (
          <span className="flex min-w-0 items-center gap-1 px-0.5">
            <span className={cx('shrink-0 font-mono text-[9px] font-semibold', typeColor(e.resourceType))}>
              {e.resourceType}
            </span>
            <span className="min-w-0 truncate font-mono text-[10.5px] text-text-dim" dir="ltr">
              <span className="text-text-faint">{displayHost(e.url)}</span>
              {e.url.pathname}
            </span>
            {roiTarget && (
              <span
                className={cx(
                  'ml-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[9px] font-mono font-bold shrink-0 border',
                  roiTarget.roiScore >= 80
                    ? 'bg-err/15 text-err border-err/30'
                    : roiTarget.roiScore >= 50
                      ? 'bg-warn/15 text-warn border-warn/30'
                      : 'bg-ok/15 text-ok border-ok/30',
                )}
                title={`ROI Score: ${roiTarget.roiScore}/100 — ${roiTarget.category}`}
              >
                ROI {roiTarget.roiScore}
              </span>
            )}
          </span>
        )}
        {visibleColumns.includes('size') && (
          <span className="text-right font-mono text-[10.5px] text-text-dim">{formatBytes(e.transferSize)}</span>
        )}
        {visibleColumns.includes('time') && (
          <span className={cx('text-right font-mono text-[10.5px]', statusColor(e.status))}>
            {formatMs(e.time)}
          </span>
        )}
        {visibleColumns.includes('timeline') && (
          <span className="px-1">
            <TimingBar e={e} compact />
          </span>
        )}
      </div>
      {mounted && (
        <div
          ref={wrapRef}
          className="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
          style={{ gridTemplateRows: localOpen ? '1fr' : '0fr' }}
        >
          <div className="min-h-0 overflow-hidden border-b border-l border-r border-accent-dim" onClick={(ev) => ev.stopPropagation()}>
            <EntryDetail e={e} />
          </div>
        </div>
      )}
    </>
  )
})
