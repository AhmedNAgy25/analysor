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

function currentHash(): string {
  return typeof location === 'undefined' ? '' : location.hash
}

/** The tab named by a URL hash such as `#/requests`, or null when it names none. */
export function tabFromHash(hash: string = currentHash()): Tab | null {
  return TAB_FROM_HASH[hash] ?? null
}

export function hashFromTab(tab: Tab): string {
  return HASH_FROM_TAB[tab]
}

/**
 * The hash the app was opened with, captured when this module first loads,
 * before the hash router starts rewriting the URL to match the current tab.
 */
const LAUNCH_HASH = currentHash()

/** A tab in the opening URL (for example a shared link) wins over the tab saved from the last visit. */
export function initialTab(savedTab: Tab, hash: string = LAUNCH_HASH): Tab {
  return tabFromHash(hash) ?? savedTab
}
