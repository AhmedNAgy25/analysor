import { useEffect } from 'react'
import { useStore } from '../../../store/index'
import { hashFromTab, tabFromHash } from '../lib/tabHash'

export { hashFromTab, tabFromHash } from '../lib/tabHash'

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

  // Sync tab → hash on tab change. Read the live store value: on mount the
  // effect above has just applied the URL's tab, while `tab` from this render
  // is still the default, and writing that back would discard the link's tab.
  useEffect(() => {
    const newHash = hashFromTab(useStore.getState().tab)
    if (location.hash !== newHash) {
      history.replaceState(null, '', newHash)
    }
  }, [tab])
}
