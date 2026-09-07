import { useState } from 'react'
import { Icon } from '../../../shared/ui/ui'

/** Stop recursing beyond this nesting depth (attacker JSON can nest arbitrarily). */
export const MAX_TREE_DEPTH = 25
/** Render at most this many sibling nodes per level; the rest collapse into a counter. */
export const MAX_SIBLINGS = 500
/**
 * Total render budget for one tree. Split deterministically between siblings
 * (no render-phase mutation, so StrictMode double-render stays consistent).
 */
export const MAX_TREE_NODES = 2000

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

export function JsonTree({
  node,
  name,
  depth,
  budget = MAX_TREE_NODES,
}: {
  node: unknown
  name?: string
  depth: number
  budget?: number
}) {
  const [open, setOpen] = useState(depth < 2)
  if (budget < 1) {
    return (
      <div className="pl-1 text-[11px] text-text-faint select-text">
        … (truncated: too many nodes)
      </div>
    )
  }
  if (depth > MAX_TREE_DEPTH) {
    return (
      <div className="pl-1 text-[11px] text-text-faint select-text">
        {name !== undefined && <span className="text-purple">&quot;{name}&quot;: </span>}
        … (max depth reached)
      </div>
    )
  }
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
  const shown = entries.slice(0, MAX_SIBLINGS)
  const hiddenCount = entries.length - shown.length
  const childBudget = Math.floor((budget - 1) / Math.max(shown.length, 1))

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
          {shown.map(([k, v]) => (
            <JsonTree key={k} node={v} name={k} depth={depth + 1} budget={childBudget} />
          ))}
          {hiddenCount > 0 && (
            <div className="pl-1 text-[11px] text-text-faint select-text">
              … +{hiddenCount.toLocaleString()} more
            </div>
          )}
        </div>
      )}
    </div>
  )
}
