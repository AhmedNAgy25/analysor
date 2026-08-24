import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

export function Badge({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded px-1 py-px font-mono text-[10.5px] leading-4 font-semibold',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function MethodBadge({ method }: { method: string }) {
  const map: Record<string, string> = {
    GET: 'bg-ok-bg text-ok',
    POST: 'bg-purple-bg text-purple',
    PUT: 'bg-accent-bg text-accent',
    PATCH: 'bg-accent-bg text-accent',
    DELETE: 'bg-err-bg text-err',
    OPTIONS: 'bg-surface-3 text-text-dim',
    HEAD: 'bg-surface-3 text-text-dim',
  }
  return <Badge className={map[method] ?? 'bg-surface-3 text-text-dim'}>{method}</Badge>
}

export function StatusBadge({ status }: { status: number }) {
  const cls =
    status === 0
      ? 'bg-err-bg text-err'
      : status < 300
        ? 'bg-ok-bg text-ok'
        : status < 400
          ? 'bg-accent-bg text-cyan'
          : status < 500
            ? 'bg-warn-bg text-warn'
            : 'bg-err-bg text-err'
  return <Badge className={cls}>{status === 0 ? 'ERR' : status}</Badge>
}
