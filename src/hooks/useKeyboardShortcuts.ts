import { useEffect, useRef } from 'react'
import { useStore } from '../store/index'

function focusSearch() {
  requestAnimationFrame(() => {
    ;(document.getElementById('request-search') as HTMLInputElement | null)?.focus()
  })
}

interface UseKeyboardShortcutsOptions {
  onOpenCommandPalette: () => void
  onOpenShortcutsModal: () => void
}

export function useKeyboardShortcuts({
  onOpenCommandPalette,
  onOpenShortcutsModal,
}: UseKeyboardShortcutsOptions) {
  const onOpenCommandPaletteRef = useRef(onOpenCommandPalette)
  const onOpenShortcutsModalRef = useRef(onOpenShortcutsModal)

  useEffect(() => {
    onOpenCommandPaletteRef.current = onOpenCommandPalette
    onOpenShortcutsModalRef.current = onOpenShortcutsModal
  }, [onOpenCommandPalette, onOpenShortcutsModal])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K -> Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenCommandPaletteRef.current()
        return
      }

      // Cmd+F or Ctrl+F -> Search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        useStore.getState().setTab('requests')
        focusSearch()
        return
      }

      const tag = (document.activeElement as HTMLElement | null)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if (typing) return

      if (e.key === '?') {
        e.preventDefault()
        onOpenShortcutsModalRef.current()
        return
      }

      if (e.key === '/') {
        e.preventDefault()
        useStore.getState().setTab('requests')
        focusSearch()
        return
      }

      if (e.key === '1') useStore.getState().setTab('summary')
      if (e.key === '2') useStore.getState().setTab('requests')
      if (e.key === '3') useStore.getState().setTab('waterfall')
      if (e.key === '4') useStore.getState().setTab('diff')

      const { tab, activeId, files, cursor, setCursor } = useStore.getState()
      const activeHar = files.find((f) => f.id === activeId)

      if (tab === 'requests' && activeHar) {
        const maxIndex = activeHar.har.entries.length - 1
        const current = cursor ?? 0
        if (e.key === 'j' || e.key === 'ArrowDown') {
          e.preventDefault()
          const next = Math.min(maxIndex, current + 1)
          setCursor(next)
        } else if (e.key === 'k' || e.key === 'ArrowUp') {
          e.preventDefault()
          const prev = Math.max(0, current - 1)
          setCursor(prev)
        }
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
