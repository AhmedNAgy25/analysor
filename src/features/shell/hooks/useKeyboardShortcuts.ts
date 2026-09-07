import { useEffect, useRef } from 'react'
import { useStore } from '../../../store/index'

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

      // Cursor navigation is handled by useRequestShortcuts in RequestsView
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
