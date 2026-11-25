import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import type { RoiTarget } from '../../summary'
import { formatBytes, formatMs } from '../../../shared/lib/format'
import { displayHost } from '../../../shared/lib/url'
import { cx } from '../../../shared/lib/cx'
import { typeColor, statusColor } from '../../../shared/lib/colors'
import { Icon, MethodBadge, StatusBadge } from '../../../shared/ui/ui'
import { EntryDetail } from '../../detail'

const ANIM_MS = 200

interface RequestCardProps {
  e: NormalizedEntry
  roiTarget?: RoiTarget
  isExpanded: boolean
  isHovered: boolean
  isCursor: boolean
  onOpen: (index: number) => void
  onHoverEnter: (index: number) => void
  onHoverLeave: () => void
}

export const RequestCard = memo(function RequestCard({
  e,
  roiTarget,
  isExpanded,
  isHovered,
  isCursor,
  onOpen,
  onHoverEnter,
  onHoverLeave,
}: RequestCardProps) {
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
          'flex flex-col gap-1 border-b p-2 cursor-pointer transition-colors select-none',
          isExpanded ? 'border-accent-dim bg-surface-2 border-t' : 'border-border/50 bg-surface hover:bg-surface-2',
          e.status >= 400 || e.error ? 'bg-err/6' : '',
          isHovered && 'bg-accent-dim/10',
          isCursor && 'ring-1 ring-inset ring-accent/60',
        )}
        onClick={() => onOpen(e.index)}
        onMouseEnter={() => onHoverEnter(e.index)}
        onMouseLeave={onHoverLeave}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <Icon
              name="chevron-right"
              className={cx(
                'h-3 w-3 shrink-0 text-text-faint transition-transform duration-200',
                isExpanded && 'rotate-90',
              )}
            />
            <MethodBadge method={e.method} />
            <StatusBadge status={e.status} />
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono shrink-0">
            <span className={cx('font-semibold', typeColor(e.resourceType))}>{e.resourceType}</span>
            <span className={statusColor(e.status)}>{formatMs(e.time)}</span>
            <span className="text-text-dim">{formatBytes(e.transferSize)}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-1 mt-0.5 ml-5">
          <span className="min-w-0 truncate font-mono text-[11px] text-text-dim" dir="ltr">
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
        </div>
      </div>
      
      {mounted && (
        <div
          ref={wrapRef}
          className="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
          style={{ gridTemplateRows: localOpen ? '1fr' : '0fr' }}
        >
          <div className="min-h-0 overflow-hidden border-b border-l border-r border-accent-dim bg-surface" onClick={(ev) => ev.stopPropagation()}>
            <EntryDetail e={e} />
          </div>
        </div>
      )}
    </>
  )
})
