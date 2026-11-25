import { useMemo } from 'react'
import { displayHost } from '../../../shared/lib/url'
import {
  clearAll,
  jumpToFilter,
  selectEntry,
  setTab,
  useActiveHar,
} from '../../../store'

export interface CommandItem {
  id: string
  category: 'Navigation' | 'Filter Quick Action' | 'Tools' | 'Request Jump'
  label: string
  detail?: string
  shortcut?: string
  action: () => void
}

export function useCommandItems(
  onClose: () => void,
  onOpenSecurityAudit: () => void,
  onOpenWhatsNew: () => void,
) {
  const activeHar = useActiveHar()

  return useMemo(() => {
    const list: CommandItem[] = [
      {
        id: 'nav-summary',
        category: 'Navigation',
        label: 'Go to Summary Tab',
        shortcut: '1',
        action: () => {
          setTab('summary')
          onClose()
        },
      },
      {
        id: 'nav-requests',
        category: 'Navigation',
        label: 'Go to Requests Tab',
        shortcut: '2',
        action: () => {
          setTab('requests')
          onClose()
        },
      },
      {
        id: 'nav-waterfall',
        category: 'Navigation',
        label: 'Go to Waterfall Tab',
        shortcut: '3',
        action: () => {
          setTab('waterfall')
          onClose()
        },
      },
      {
        id: 'nav-diff',
        category: 'Navigation',
        label: 'Go to Diff Tab',
        shortcut: '4',
        action: () => {
          setTab('diff')
          onClose()
        },
      },
      {
        id: 'filter-errors',
        category: 'Filter Quick Action',
        label: 'Filter Errors Only (4xx / 5xx)',
        action: () => {
          jumpToFilter({ errorsOnly: true })
          onClose()
        },
      },
      {
        id: 'filter-fetch',
        category: 'Filter Quick Action',
        label: 'Filter Fetch / XHR Requests',
        action: () => {
          jumpToFilter({ type: 'fetch/xhr' })
          onClose()
        },
      },
      {
        id: 'filter-clear',
        category: 'Filter Quick Action',
        label: 'Clear All Filters',
        action: () => {
          jumpToFilter({})
          onClose()
        },
      },
      {
        id: 'tool-audit',
        category: 'Tools',
        label: 'Security & Privacy Audit (Redact Secrets)',
        shortcut: 'Sec',
        action: () => {
          onClose()
          onOpenSecurityAudit()
        },
      },
      {
        id: 'tool-whats-new',
        category: 'Tools',
        label: "What's New in Analysor",
        action: () => {
          onClose()
          onOpenWhatsNew()
        },
      },
      {
        id: 'tool-clear-all',
        category: 'Tools',
        label: 'Clear All Loaded HAR Files',
        action: () => {
          clearAll()
          onClose()
        },
      },
    ]

    if (activeHar) {
      for (const e of activeHar.har.entries.slice(0, 30)) {
        list.push({
          id: `req-${e.index}`,
          category: 'Request Jump',
          label: `${e.method} ${e.url.pathname}`,
          detail: `${e.status} · ${displayHost(e.url)}`,
          action: () => {
            selectEntry(e.index)
            onClose()
          },
        })
      }
    }

    return list
  }, [activeHar, onClose, onOpenSecurityAudit, onOpenWhatsNew])
}
