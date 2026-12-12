import type { NormalizedHar } from '../shared/types/har'
import type { FilterState } from '../shared/lib/filter'
import type { Stats } from '../features/summary/lib/stats'
import type { SortKey } from '../features/requests/lib/requests'

export type Tab = 'summary' | 'requests' | 'waterfall' | 'diff'

export interface SortState {
  key: SortKey
  dir: 1 | -1
}

export interface SecurityNotice {
  fileId: string
  fileName: string
  totalFindings: number
}

export interface HarFile {
  id: string
  name: string
  size: number
  har: NormalizedHar
  stats: Stats
  parseMs: number
}

export interface ArchiveItem {
  id: string
  fileName: string
  capturedAt: string
  url?: string
  entryCount: number
  fileSizeBytes: number
  tags: string[]
}

export interface StorageStatsInfo {
  totalBytes: number
  archiveCount: number
  quotaBytes: number
  archives: ArchiveItem[]
}

export interface FileState {
  files: HarFile[]
  loading: { id: string; name: string; stage: 'reading' | 'parsing' | 'hydrating'; progress?: number } | null
  activeId: string | null
  compareId: string | null
  error: string | null
  securityNotice: SecurityNotice | null
  storageHydrated: boolean
  storageStats: StorageStatsInfo | null
  storageBackend: 'fs' | 'idb'
}

export interface SanitizeOutcome {
  /** True when the persistent copy (server archive or IndexedDB) was updated too. */
  stored: boolean
  /** Backend that owns the persistent copy: 'fs' (analysor view server) or 'idb' (browser only). */
  backend: 'fs' | 'idb'
}

export interface FileActions {
  initStorage: () => Promise<void>
  loadFiles: (files: FileList | File[]) => Promise<void>
  removeFile: (id: string) => void
  clearAll: () => void
  setActive: (id: string) => void
  setCompare: (id: string | null) => void
  toggleCompare: (id: string) => void
  clearError: () => void
  dismissSecurityNotice: () => void
  sanitizeFile: (fileId: string, options?: { inPlace?: boolean; download?: boolean }) => Promise<SanitizeOutcome>
  fetchStorageStats: () => Promise<void>
  pruneStorage: (options?: { keepCount?: number; maxAgeDays?: number }) => Promise<string[]>
  tagStorageArchive: (id: string, tags: string[]) => Promise<void>
  deleteStorageArchive: (id: string) => Promise<void>
  loadArchiveFromBackend: (id: string) => Promise<void>
}

export interface UIState {
  tab: Tab
  visibleColumns: string[]
  columnWidths: Record<string, number>
  tourCompleted: boolean
}

export interface UIActions {
  initPreferences: () => void
  setTab: (tab: Tab) => void
  setVisibleColumns: (cols: string[]) => void
  setColumnWidth: (id: string, width: number) => void
  resetColumns: () => void
  completeTour: () => void
}

export interface FilterStateData {
  filter: FilterState
  sort: SortState
  roiMode: boolean
  filterDevNoise: boolean
  expanded: Set<number>
  hoveredEntry: number | null
  cursor: number | null
  pendingSelect: number | null
}

export interface FilterActions {
  setFilter: (filter: FilterState) => void
  setRoiMode: (enabled: boolean) => void
  setFilterDevNoise: (enabled: boolean) => void
  toggleDevNoise: () => void
  jumpToFilter: (partial: Partial<FilterState>) => void
  setSort: (key: SortKey, dir: 1 | -1) => void
  toggleExpand: (index: number) => void
  openEntry: (index: number) => void
  collapseAll: () => void
  setHoveredEntry: (index: number | null) => void
  setCursor: (index: number | null) => void
  selectEntry: (index: number) => void
  selectEntryInFile: (fileId: string, index: number) => void
  clearPendingSelect: () => void
}

export type AppState = FileState & UIState & FilterStateData
export type AppActions = FileActions & UIActions & FilterActions
export type StoreState = AppState & AppActions
