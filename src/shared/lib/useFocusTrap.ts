import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function trapTab(e: KeyboardEvent, container: HTMLElement) {
  // Read on every press: a dialog's buttons can change while it is open
  const focusable = container.querySelectorAll<HTMLElement>(FOCUSABLE)
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (!container.contains(document.activeElement)) {
    // The focused element is gone, e.g. the row it was in was deleted
    e.preventDefault()
    first.focus()
  } else if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

/** A confirmation opened on top of a dialog handles Tab and Escape itself. */
function isConfirmOpen(): boolean {
  return document.querySelector('[role="alertdialog"]') !== null
}

/**
 * Keeps keyboard focus inside a dialog, gives it back on close, and runs
 * `onEscape` when Escape is pressed anywhere while the dialog is open.
 */
export function useFocusTrap(active: boolean, onEscape?: () => void) {
  const containerRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onEscapeRef = useRef(onEscape)

  useEffect(() => {
    onEscapeRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    if (!active) return
    const container = containerRef.current
    if (!container) return

    previousFocusRef.current = document.activeElement as HTMLElement
    container.querySelector<HTMLElement>(FOCUSABLE)?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isConfirmOpen()) return
      if (e.key === 'Tab') {
        trapTab(e, container)
      } else if (e.key === 'Escape' && onEscapeRef.current) {
        e.preventDefault()
        // Keep page-level shortcuts from acting on the same key press
        e.stopPropagation()
        onEscapeRef.current()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [active])

  return containerRef
}
