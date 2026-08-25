import { useEffect, useRef } from 'react'
import { cx } from '../../lib/cx'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'default'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const originalFocus = document.activeElement as HTMLElement
    
    // Slight delay to allow DOM to render before focusing
    requestAnimationFrame(() => cancelRef.current?.focus())

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      } else if (e.key === 'Tab') {
        const focusable = containerRef.current?.querySelectorAll<HTMLElement>('button')
        if (focusable && focusable.length === 2) {
          if (e.shiftKey && document.activeElement === focusable[0]) {
            e.preventDefault()
            focusable[1].focus()
          } else if (!e.shiftKey && document.activeElement === focusable[1]) {
            e.preventDefault()
            focusable[0].focus()
          }
        }
      }
    }
    
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // Return focus when closed
      if (originalFocus && typeof originalFocus.focus === 'function') {
        originalFocus.focus()
      }
    }
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-bg/80 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
        className="w-full max-w-sm rounded-lg border border-border bg-surface shadow-xl flex flex-col overflow-hidden"
      >
        <div className="p-5 flex flex-col gap-2">
          <h2 id="confirm-title" className="text-sm font-semibold text-text">{title}</h2>
          <p id="confirm-desc" className="text-xs text-text-dim leading-relaxed">{message}</p>
        </div>
        <div className="bg-surface-2 p-3 flex items-center justify-end gap-2 border-t border-border-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="btn-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cx(
              'btn-sm !border-transparent text-white',
              variant === 'danger' 
                ? '!bg-err hover:!bg-err/90 focus:ring-2 focus:ring-err/50' 
                : '!bg-accent hover:!bg-accent/90 focus:ring-2 focus:ring-accent/50'
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
