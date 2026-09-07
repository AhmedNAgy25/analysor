import { useEffect } from 'react'
import type { NormalizedEntry } from '../../../shared/types/har'
import {
  collapseAll,
  openEntry,
  setCursor,
  useStore,
} from '../../../store'

export function useRequestShortcuts(
  sorted: NormalizedEntry[],
  indexOfEntry: Map<number, number>
) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Do not apply shortcuts if a modal is open
      if (document.querySelector('[role="dialog"]')) return

      const tag = (document.activeElement as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') (document.activeElement as HTMLElement)?.blur()
        return
      }

      const state = useStore.getState()
      const cursor = state.cursor
      const expanded = state.expanded

      if (e.key === 'Escape') {
        if (expanded.size) collapseAll()
        else setCursor(null)
        return
      }
      if (!sorted.length) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k') {
        e.preventDefault()
        const cur = cursor !== null ? indexOfEntry.get(cursor) : null
        if (cur === undefined || cur === null) {
          setCursor(sorted[0].index)
          return
        }
        const isDown = e.key === 'ArrowDown' || e.key === 'j'
        const next = isDown ? Math.min(cur + 1, sorted.length - 1) : Math.max(cur - 1, 0)
        setCursor(sorted[next].index)
      } else if (e.key === 'Enter' && cursor !== null) {
        openEntry(cursor)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sorted, indexOfEntry])
}
