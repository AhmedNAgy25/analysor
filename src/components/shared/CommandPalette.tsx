import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clearAll,
  jumpToFilter,
  selectEntry,
  setTab,
  useActiveHar,
} from '../../store'
import { useFocusTrap } from '../../lib/useFocusTrap'
import { Icon } from './ui'
import { cx } from '../../lib/cx'

interface CommandItem {
  id: string
  category: 'Navigation' | 'Filter Quick Action' | 'Tools' | 'Request Jump'
  label: string
  detail?: string
  shortcut?: string
  action: () => void
}

export function CommandPalette({
  onClose,
  onOpenSecurityAudit,
}: {
  onClose: () => void
  onOpenSecurityAudit: () => void
}) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)

  const ref = useFocusTrap(true)
  const activeHar = useActiveHar()
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])

  const commands = useMemo(() => {
    const list: CommandItem[] = [
      {
        id: 'nav-summary',
        category: 'Navigation',
        label: 'Go to Summary Tab',
        shortcut: '1',
        action: () => {
          setTab('summary')
          onClose()
        },
      },
      {
        id: 'nav-requests',
        category: 'Navigation',
        label: 'Go to Requests Tab',
        shortcut: '2',
        action: () => {
          setTab('requests')
          onClose()
        },
      },
      {
        id: 'nav-waterfall',
        category: 'Navigation',
        label: 'Go to Waterfall Tab',
        shortcut: '3',
        action: () => {
          setTab('waterfall')
          onClose()
        },
      },
      {
        id: 'nav-diff',
        category: 'Navigation',
        label: 'Go to Diff Tab',
        shortcut: '4',
        action: () => {
          setTab('diff')
          onClose()
        },
      },
      {
        id: 'filter-errors',
        category: 'Filter Quick Action',
        label: 'Filter Errors Only (4xx / 5xx)',
        action: () => {
          jumpToFilter({ errorsOnly: true })
          onClose()
        },
      },
      {
        id: 'filter-fetch',
        category: 'Filter Quick Action',
        label: 'Filter Fetch / XHR Requests',
        action: () => {
          jumpToFilter({ type: 'fetch/xhr' })
          onClose()
        },
      },
      {
        id: 'filter-clear',
        category: 'Filter Quick Action',
        label: 'Clear All Filters',
        action: () => {
          jumpToFilter({})
          onClose()
        },
      },
      {
        id: 'tool-audit',
        category: 'Tools',
        label: 'Security & Privacy Audit (Redact Secrets)',
        shortcut: 'Sec',
        action: () => {
          onClose()
          onOpenSecurityAudit()
        },
      },
      {
        id: 'tool-clear-all',
        category: 'Tools',
        label: 'Clear All Loaded HAR Files',
        action: () => {
          clearAll()
          onClose()
        },
      },
    ]

    if (activeHar) {
      for (const e of activeHar.har.entries.slice(0, 30)) {
        list.push({
          id: `req-${e.index}`,
          category: 'Request Jump',
          label: `${e.method} ${e.url.pathname}`,
          detail: `${e.status} · ${e.url.host}`,
          action: () => {
            selectEntry(e.index)
            onClose()
          },
        })
      }
    }

    return list
  }, [activeHar, onClose, onOpenSecurityAudit])

  const filteredCommands = useMemo(() => {
    if (!query.trim()) return commands
    const q = query.toLowerCase()
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.detail && c.detail.toLowerCase().includes(q)),
    )
  }, [commands, query])

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  // Scroll selected item into view whenever selectedIndex changes
  useEffect(() => {
    const el = itemRefs.current[selectedIndex]
    if (el) {
      el.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!filteredCommands.length) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => (i + 1) % filteredCommands.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => (i - 1 + filteredCommands.length) % filteredCommands.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const item = filteredCommands[selectedIndex]
      if (item) item.action()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-xs pt-[12vh] px-4 select-none animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cmd-title"
      ref={ref}
    >
      <div
        className="flex max-h-[70vh] w-full max-w-xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="relative flex items-center border-b border-border px-3 py-2.5 bg-surface-2">
          <Icon name="search" className="h-4 w-4 text-text-faint absolute left-3.5 pointer-events-none" />
          <input
            id="cmd-title"
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, tab, or request URL… (Esc to exit)"
            className="w-full bg-transparent pl-8 pr-4 text-sm font-mono text-text outline-none placeholder:text-text-faint"
          />
          <span className="rounded bg-surface-3 border border-border px-1.5 py-0.5 text-[10px] font-mono text-text-faint">
            ESC
          </span>
        </div>

        {/* Command List */}
        <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-1.5 divide-y divide-border/30">
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-xs text-text-faint">No matching commands found</div>
          ) : (
            filteredCommands.map((item, idx) => {
              const isSelected = idx === selectedIndex
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el
                  }}
                  onClick={item.action}
                  onMouseMove={() => {
                    if (selectedIndex !== idx) setSelectedIndex(idx)
                  }}
                  className={cx(
                    'flex items-center justify-between rounded px-2.5 py-2 text-xs cursor-pointer transition-colors',
                    isSelected ? 'bg-accent/15 text-accent font-medium' : 'text-text hover:bg-surface-2',
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[9.5px] text-text-dim border border-border shrink-0">
                      {item.category}
                    </span>
                    <span className="truncate">{item.label}</span>
                    {item.detail && (
                      <span className="text-[10.5px] text-text-faint truncate">{item.detail}</span>
                    )}
                  </div>
                  {item.shortcut && (
                    <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-mono text-text-dim border border-border shrink-0 ml-2">
                      {item.shortcut}
                    </span>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between border-t border-border bg-surface-2 px-3 py-1.5 text-[10.5px] text-text-faint font-mono">
          <span>↑↓ Navigate · ↵ Select · Esc Close</span>
          <span>Cmd + K</span>
        </div>
      </div>
    </div>
  )
}
