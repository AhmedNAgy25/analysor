import { useEffect, useRef, useState } from 'react'
import { cx } from '../../lib/cx'
import { Icon } from './icons'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  value: string
  onChange: (val: string) => void
  options: SelectOption[]
  placeholder: string
  className?: string
  id?: string
  'aria-label'?: string
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
  className = '',
  id,
  'aria-label': ariaLabel,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((o) => o.value === value)
  const displayLabel = selectedOption ? selectedOption.label : placeholder

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div ref={containerRef} className={cx('relative inline-block', className)}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cx(
          'field flex w-full cursor-pointer items-center justify-between gap-1.5 whitespace-nowrap text-left select-none',
          value !== '' ? 'text-text font-medium' : 'text-text-dim',
          isOpen && 'border-accent bg-surface-3',
        )}
      >
        <span className="truncate">{displayLabel}</span>
        <Icon
          name="chevron-down"
          className={cx(
            'h-3 w-3 shrink-0 text-text-faint transition-transform duration-150',
            isOpen && 'rotate-180 text-accent',
          )}
        />
      </button>

      {isOpen && (
        <div role="listbox" className="absolute top-[calc(100%+4px)] left-0 z-50 min-w-full max-w-[280px] rounded border border-border bg-surface-2 p-1 shadow-lg max-h-60 overflow-y-auto">
          <button
            type="button"
            role="option"
            aria-selected={value === ''}
            onClick={() => {
              onChange('')
              setIsOpen(false)
            }}
            className={cx(
              'flex w-full items-center justify-between rounded px-2 py-1 text-left font-mono text-[11px] transition-colors hover:bg-surface-3',
              value === '' ? 'bg-surface-3 text-accent font-semibold' : 'text-text-dim',
            )}
          >
            <span className="truncate">{placeholder}</span>
            {value === '' && <Icon name="check" className="h-3 w-3 text-accent shrink-0" />}
          </button>
          {options.map((opt) => {
            const isSelected = value === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value)
                  setIsOpen(false)
                }}
                className={cx(
                  'flex w-full items-center justify-between rounded px-2 py-1 text-left font-mono text-[11px] transition-colors hover:bg-surface-3',
                  isSelected ? 'bg-surface-3 text-accent font-semibold' : 'text-text-dim',
                )}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Icon name="check" className="h-3 w-3 text-accent shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
