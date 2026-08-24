import { create } from 'zustand'
import { parseHar, type NormalizedHar } from './lib/har'
import { computeStats, DEFAULT_FILTER, type FilterState, type Stats } from './lib/stats'
import type { SortKey } from './lib/requests'
import { parseInWorker } from './lib/parseClient'
import { redactHarDoc, scanHarForSecrets } from './lib/security'
import {
  clearAllHarFilesFromStorage,
  deleteHarFileFromStorage,
  getAllHarFilesFromStorage,
  saveHarFileToStorage,
} from './lib/storage'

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

interface AppState {
  files: HarFile[]
  loading: { id: string; name: string; stage: 'reading' | 'parsing' | 'restoring' } | null
  activeId: string | null
  compareId: string | null
  tab: Tab
  pendingSelect: number | null
  error: string | null
  securityNotice: SecurityNotice | null
  filter: FilterState
  sort: SortState
  expanded: Set<number>
  hoveredEntry: number | null
  cursor: number | null
  storageHydrated: boolean
}

interface AppActions {
  initStorage: () => Promise<void>
  loadFiles: (files: FileList | File[]) => Promise<void>
  removeFile: (id: string) => void
  clearAll: () => void
  setActive: (id: string) => void
  setCompare: (id: string | null) => void
  toggleCompare: (id: string) => void
  setTab: (tab: Tab) => void
  selectEntry: (index: number) => void
  selectEntryInFile: (fileId: string, index: number) => void
  setFilter: (filter: FilterState) => void
  jumpToFilter: (partial: Partial<FilterState>) => void
  setSort: (key: SortKey, dir: 1 | -1) => void
  toggleExpand: (index: number) => void
  openEntry: (index: number) => void
  collapseAll: () => void
  setHoveredEntry: (index: number | null) => void
  setCursor: (index: number | null) => void
  clearPendingSelect: () => void
  clearError: () => void
  dismissSecurityNotice: () => void
  sanitizeFile: (fileId: string, options?: { inPlace?: boolean; download?: boolean }) => Promise<void>
}

let uid = 0

export const useStore = create<AppState & AppActions>()((set, get) => ({
  files: [],
  loading: null,
  activeId: null,
  compareId: null,
  tab: 'summary',
  pendingSelect: null,
  error: null,
  securityNotice: null,
  filter: DEFAULT_FILTER,
  sort: { key: 'index', dir: 1 },
  expanded: new Set(),
  hoveredEntry: null,
  cursor: null,
  storageHydrated: false,

  async initStorage() {
    if (get().storageHydrated) return
    try {
      const persistedFiles = await getAllHarFilesFromStorage()
      if (persistedFiles.length > 0) {
        const firstFile = persistedFiles[0]
        const security = scanHarForSecrets(firstFile.har.entries)
        const securityNotice =
          security.totalFindings > 0
            ? { fileId: firstFile.id, fileName: firstFile.name, totalFindings: security.totalFindings }
            : null

        set({
          files: persistedFiles,
          activeId: firstFile.id,
          securityNotice,
          storageHydrated: true,
        })
      } else {
        set({ storageHydrated: true })
      }
    } catch {
      set({ storageHydrated: true })
    }
  },

  async loadFiles(files) {
    const list = Array.from(files).filter((f) => f.name.toLowerCase().endsWith('.har'))
    if (!list.length) {
      set({ error: 'Please choose .har files' })
      return
    }
    for (const file of list) {
      const id = `${Date.now()}-${uid++}`
      set({ loading: { id, name: file.name, stage: 'reading' }, error: null })
      try {
        const text = await file.text()
        set({ loading: { id, name: file.name, stage: 'parsing' } })
        const { har, stats, parseMs } = await parseInWorker(text, file.name, file.size)
        const hf: HarFile = { id, name: file.name, size: file.size, har, stats, parseMs }

        // Save to IndexedDB asynchronously
        await saveHarFileToStorage(hf)

        const { files, activeId } = get()
        const security = scanHarForSecrets(har.entries)
        const nextNotice =
          security.totalFindings > 0
            ? { fileId: id, fileName: file.name, totalFindings: security.totalFindings }
            : get().securityNotice

        set({
          files: [...files, hf],
          activeId: activeId ?? id,
          loading: null,
          securityNotice: nextNotice,
        })
      } catch (e) {
        set({
          error: e instanceof Error ? e.message : `Failed to parse ${file.name}`,
          loading: null,
        })
      }
    }
  },

  removeFile(id) {
    const { files, activeId, compareId, securityNotice } = get()
    deleteHarFileFromStorage(id)

    const next = files.filter((f) => f.id !== id)
    let nextActive = activeId
    let nextCompare = compareId
    if (nextActive === id) nextActive = next[next.length - 1]?.id ?? null
    if (nextCompare === id) nextCompare = null
    const nextNotice = securityNotice?.fileId === id ? null : securityNotice
    set({ files: next, activeId: nextActive, compareId: nextCompare, securityNotice: nextNotice })
  },

  clearAll() {
    clearAllHarFilesFromStorage()
    set({ files: [], activeId: null, compareId: null, error: null, securityNotice: null })
  },

  setActive(id) {
    set({ activeId: id })
  },

  setCompare(id) {
    set({ compareId: id })
  },

  toggleCompare(id) {
    const { compareId, activeId } = get()
    set({ compareId: compareId === id ? null : id, activeId: activeId ?? id })
  },

  setTab(tab) {
    set({ tab })
  },

  selectEntry(index) {
    set({ tab: 'requests', pendingSelect: index })
  },

  selectEntryInFile(fileId, index) {
    set({ tab: 'requests', pendingSelect: index, activeId: fileId })
  },

  setFilter(filter) {
    set({ filter })
  },

  jumpToFilter(partial) {
    set({ filter: { ...DEFAULT_FILTER, ...partial }, tab: 'requests', pendingSelect: null })
  },

  setSort(key, dir) {
    set({ sort: { key, dir } })
  },

  toggleExpand(index) {
    const expanded = new Set(get().expanded)
    if (expanded.has(index)) expanded.delete(index)
    else expanded.add(index)
    set({ expanded })
  },

  openEntry(index) {
    const expanded = new Set(get().expanded)
    if (expanded.has(index)) expanded.delete(index)
    else expanded.add(index)
    set({ cursor: index, expanded })
  },

  collapseAll() {
    set({ expanded: new Set() })
  },

  setHoveredEntry(index) {
    set({ hoveredEntry: index })
  },

  setCursor(index) {
    set({ cursor: index })
  },

  clearPendingSelect() {
    set({ pendingSelect: null })
  },

  clearError() {
    set({ error: null })
  },

  dismissSecurityNotice() {
    set({ securityNotice: null })
  },

  async sanitizeFile(fileId, options = {}) {
    const { inPlace = true, download = false } = options
    const file = get().files.find((f) => f.id === fileId)
    if (!file) return

    const redactedRawHar = redactHarDoc(file.har.raw)
    const jsonStr = JSON.stringify(redactedRawHar, null, 2)

    if (download) {
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name.replace(/\.har$/i, '') + '.sanitized.har'
      a.click()
      URL.revokeObjectURL(url)
    }

    if (inPlace) {
      try {
        const newHar = parseHar(jsonStr, file.name, file.size)
        const newStats = computeStats(newHar)
        const updatedFile: HarFile = {
          ...file,
          har: newHar,
          stats: newStats,
        }

        await saveHarFileToStorage(updatedFile)

        const { files, securityNotice } = get()
        const nextFiles = files.map((f) => (f.id === fileId ? updatedFile : f))
        const nextNotice = securityNotice?.fileId === fileId ? null : securityNotice

        set({
          files: nextFiles,
          securityNotice: nextNotice,
        })
      } catch (err) {
        console.error('Failed to update sanitized file in memory / storage:', err)
      }
    }
  },
}))

export function useActiveHar(): HarFile | null {
  return useStore((s) => s.files.find((f) => f.id === s.activeId) ?? null)
}

export function useCompareHar(): HarFile | null {
  return useStore((s) => (s.compareId ? s.files.find((f) => f.id === s.compareId) ?? null : null))
}

export function loadFiles(files: FileList | File[]) {
  return useStore.getState().loadFiles(files)
}

export function removeFile(id: string) {
  useStore.getState().removeFile(id)
}

export function clearAll() {
  useStore.getState().clearAll()
}

export function setActive(id: string) {
  useStore.getState().setActive(id)
}

export function setCompare(id: string | null) {
  useStore.getState().setCompare(id)
}

export function toggleCompare(id: string) {
  useStore.getState().toggleCompare(id)
}

export function setTab(tab: Tab) {
  useStore.getState().setTab(tab)
}

export function selectEntry(index: number) {
  useStore.getState().selectEntry(index)
}

export function selectEntryInFile(fileId: string, index: number) {
  useStore.getState().selectEntryInFile(fileId, index)
}

export function setFilter(filter: FilterState) {
  useStore.getState().setFilter(filter)
}

export function jumpToFilter(partial: Partial<FilterState>) {
  useStore.getState().jumpToFilter(partial)
}

export function setSort(key: SortKey, dir: 1 | -1) {
  useStore.getState().setSort(key, dir)
}

export function toggleExpand(index: number) {
  useStore.getState().toggleExpand(index)
}

export function openEntry(index: number) {
  useStore.getState().openEntry(index)
}

export function collapseAll() {
  useStore.getState().collapseAll()
}

export function setHoveredEntry(index: number | null) {
  useStore.getState().setHoveredEntry(index)
}

export function setCursor(index: number | null) {
  useStore.getState().setCursor(index)
}

export function clearPendingSelect() {
  useStore.getState().clearPendingSelect()
}

export function clearError() {
  useStore.getState().clearError()
}

export function dismissSecurityNotice() {
  useStore.getState().dismissSecurityNotice()
}

export function sanitizeFile(fileId: string, options?: { inPlace?: boolean; download?: boolean }) {
  return useStore.getState().sanitizeFile(fileId, options)
}

