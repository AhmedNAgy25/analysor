const STORAGE_KEY = 'analysor-preferences'

export interface UserPreferences {
  lastTab: string         // 'summary' | 'requests' | 'waterfall' | 'diff'
  sortKey: string         // SortKey
  sortDir: 1 | -1
  visibleColumns: string[] // column IDs that are visible
  columnWidths: Record<string, number> // column ID -> width in px
  tourCompleted: boolean
  lastSeenVersion: string // newest version whose notes were shown, '' when none
}

const DEFAULTS: UserPreferences = {
  lastTab: 'summary',
  sortKey: 'index',
  sortDir: 1,
  visibleColumns: ['index', 'method', 'status', 'resource', 'size', 'time', 'timeline'],
  columnWidths: {},
  tourCompleted: false,
  lastSeenVersion: '',
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function savePreferences(prefs: Partial<UserPreferences>): void {
  try {
    const current = loadPreferences()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...prefs }))
  } catch { /* ignore quota errors */ }
}
