import { useEffect } from 'react'
import { useStore } from '../../../store/index'
import type { Tab } from '../../../store/types'

const TAB_FROM_HASH: Record<string, Tab> = {
  '#/summary': 'summary',
  '#/requests': 'requests',
  '#/waterfall': 'waterfall',
  '#/diff': 'diff',
}

const HASH_FROM_TAB: Record<Tab, string> = {
  summary: '#/summary',
  requests: '#/requests',
  waterfall: '#/waterfall',
  diff: '#/diff',
}

export function tabFromHash(): Tab | null {
  return TAB_FROM_HASH[location.hash] ?? null
}

export function hashFromTab(tab: Tab): string {
  return HASH_FROM_TAB[tab]
}

export function useHashRouter() {
  const tab = useStore((s) => s.tab)

  // Sync hash → tab on mount and hashchange
  useEffect(() => {
    const syncFromHash = () => {
      const t = tabFromHash()
      if (t && t !== useStore.getState().tab) useStore.getState().setTab(t)
    }
    syncFromHash() // initial load
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  // Sync tab → hash on tab change
  useEffect(() => {
    const newHash = hashFromTab(tab)
    if (location.hash !== newHash) {
      history.replaceState(null, '', newHash)
    }
  }, [tab])
}
