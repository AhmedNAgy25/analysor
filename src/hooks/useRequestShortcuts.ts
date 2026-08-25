import { useEffect } from 'react'
import type { NormalizedEntry } from '../lib/har'
import {
  collapseAll,
  openEntry,
  setCursor,
  useStore,
} from '../store'

export function useRequestShortcuts(
  sorted: NormalizedEntry[],
  indexOfEntry: Map<number, number>
) {
  const cursor = useStore((s) => s.cursor)
  const expanded = useStore((s) => s.expanded)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') (document.activeElement as HTMLElement)?.blur()
        return
      }
      if (e.key === 'Escape') {
        if (expanded.size) collapseAll()
        else setCursor(null)
        return
      }
      if (!sorted.length) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const cur = cursor !== null ? indexOfEntry.get(cursor) : null
        if (cur === undefined || cur === null) {
          setCursor(sorted[0].index)
          return
        }
        const next =
          e.key === 'ArrowDown' ? Math.min(cur + 1, sorted.length - 1) : Math.max(cur - 1, 0)
        setCursor(sorted[next].index)
      } else if (e.key === 'Enter' && cursor !== null) {
        openEntry(cursor)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sorted, indexOfEntry, cursor, expanded])
}
