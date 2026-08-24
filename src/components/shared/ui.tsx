import { useState, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon } from './icons'

export { Icon }
export { Badge, MethodBadge, StatusBadge } from './badges'

export function CopyButton({
  text,
  label = 'Copy',
  className = '',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        } catch {
          /* ignore */
        }
      }}
      className={cx(
        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium',
        'border border-border bg-surface-2 hover:bg-surface-3 transition-colors',
        copied ? 'text-ok' : 'text-text-dim hover:text-text',
        className,
      )}
    >
      <Icon name={copied ? 'check' : 'copy'} className="w-3 h-3" />
      {copied ? 'Copied' : label}
    </button>
  )
}

export function KVPairs({
  data,
  empty = 'No items',
}: {
  data: { name: string; value: string; comment?: string }[]
  empty?: string
}) {
  if (!data.length) return <div className="px-2 py-1.5 text-[11px] text-text-faint">{empty}</div>
  return (
    <table className="w-full border-collapse font-mono text-[11px]">
      <tbody>
        {data.map((d, i) => (
          <tr key={i} className="border-b border-border/60 last:border-0 align-top">
            <td className="py-1 pr-3 pl-2 whitespace-nowrap text-text-dim w-[200px] max-w-[280px] truncate select-text">
              {d.name}
            </td>
            <td className="py-1 pr-2 break-all whitespace-pre-wrap text-text select-text">
              {d.value}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function StatCard({
  label,
  value,
  sub,
  accent = false,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  accent?: boolean
}) {
  return (
    <div
      className={cx(
        'flex flex-col gap-0.5 rounded border border-border bg-surface px-2.5 py-1.5 min-w-[120px]',
        accent && 'border-accent-dim',
      )}
    >
      <span className="text-[10px] uppercase tracking-wider text-text-faint">{label}</span>
      <span className="font-mono text-[15px] font-semibold leading-5 text-text">{value}</span>
      {sub && <span className="text-[10.5px] text-text-dim">{sub}</span>}
    </div>
  )
}

export function Empty({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex flex-col items-center text-center">
        <Icon name="info" className="mx-auto mb-2 h-6 w-6 text-text-faint" />
        <p className="text-xs text-text-dim">{message}</p>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  )
}
