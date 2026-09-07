import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../../../shared/lib/useFocusTrap'
import { Icon } from '../../../shared/ui/icons'
import { useCommandItems } from '../hooks/useCommandItems'
import { CommandItemRow } from './CommandItemRow'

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
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])

  const commands = useCommandItems(onClose, onOpenSecurityAudit)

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
            filteredCommands.map((item, idx) => (
              <CommandItemRow
                key={item.id}
                item={item}
                isSelected={idx === selectedIndex}
                onClick={item.action}
                onMouseEnter={() => {
                  if (selectedIndex !== idx) setSelectedIndex(idx)
                }}
                rowRef={(el) => {
                  itemRefs.current[idx] = el
                }}
              />
            ))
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
