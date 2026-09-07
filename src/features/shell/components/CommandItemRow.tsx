import type { CommandItem } from '../hooks/useCommandItems'
import { cx } from '../../../shared/lib/cx'

export interface CommandItemRowProps {
  item: CommandItem
  isSelected: boolean
  onClick: () => void
  onMouseEnter: () => void
  rowRef: (el: HTMLDivElement | null) => void
}

export function CommandItemRow({
  item,
  isSelected,
  onClick,
  onMouseEnter,
  rowRef,
}: CommandItemRowProps) {
  return (
    <div
      ref={rowRef}
      onClick={onClick}
      onMouseMove={onMouseEnter}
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
}
