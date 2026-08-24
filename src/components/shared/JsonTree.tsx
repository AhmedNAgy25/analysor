import { useState } from 'react'
import { Icon } from './ui'

function JsonValue({ v }: { v: unknown }) {
  const t = typeof v
  if (v === null) return <span className="text-warn">null</span>
  if (t === 'string') {
    const s = String(v)
    return (
      <span className="text-ok">
        &quot;{s.slice(0, 400)}
        {s.length > 400 ? '…' : ''}&quot;
      </span>
    )
  }
  if (t === 'number') return <span className="text-cyan">{String(v)}</span>
  if (t === 'boolean') return <span className="text-purple">{String(v)}</span>
  return <span className="text-text-dim">{String(v)}</span>
}

export function JsonTree({ node, name, depth }: { node: unknown; name?: string; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const isObj = node !== null && typeof node === 'object'
  if (!isObj) {
    return (
      <div className="whitespace-pre-wrap break-all pl-1 select-text">
        {name !== undefined && <span className="text-purple">&quot;{name}&quot;: </span>}
        <JsonValue v={node} />
      </div>
    )
  }
  const entries = Array.isArray(node)
    ? node.map((v, i) => [String(i), v] as const)
    : Object.entries(node as Record<string, unknown>)
  const keys = Array.isArray(node) ? node : Object.keys(node as Record<string, unknown>)

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1 rounded px-0.5 py-px text-left hover:bg-surface-2"
      >
        <Icon name={open ? 'chevron-down' : 'chevron-right'} className="h-2.5 w-2.5 shrink-0 text-text-faint" />
        {name !== undefined && <span className="text-purple">&quot;{name}&quot;: </span>}
        <span className="text-text-dim">
          {Array.isArray(node) ? `[${keys.length}]` : `{${keys.length}}`}
        </span>
      </button>
      {open && (
        <div className="ml-2.5 border-l border-border/60 pl-3">
          {entries.map(([k, v]) => (
            <JsonTree key={k} node={v} name={k} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  )
}
