import { type StateCreator } from 'zustand'
import type { StoreState, FilterStateData, FilterActions } from '../../../store/types'
import { DEFAULT_FILTER, type FilterState } from '../../../shared/lib/filter'
import { savePreferences } from '../../../shared/lib/preferences'
import type { SortKey } from '../lib/requests'

export const createFilterSlice: StateCreator<StoreState, [], [], FilterStateData & FilterActions> = (set, get) => ({
  filter: DEFAULT_FILTER,
  sort: { key: 'index', dir: 1 },
  roiMode: false,
  filterDevNoise: true,
  expanded: new Set(),
  hoveredEntry: null,
  cursor: null,
  pendingSelect: null,

  setFilter(filter: FilterState) {
    set({ filter })
  },

  setRoiMode(roiMode: boolean) {
    set({ roiMode })
  },

  setFilterDevNoise(filterDevNoise: boolean) {
    set({ filterDevNoise })
  },

  toggleDevNoise() {
    set((s) => ({ filterDevNoise: !s.filterDevNoise }))
  },

  jumpToFilter(partial: Partial<FilterState>) {
    set({ filter: { ...DEFAULT_FILTER, ...partial }, pendingSelect: null })
    get().setTab('requests')
  },

  setSort(key: SortKey, dir: 1 | -1) {
    savePreferences({ sortKey: key, sortDir: dir })
    set({ sort: { key, dir } })
  },

  toggleExpand(index: number) {
    const expanded = new Set(get().expanded)
    if (expanded.has(index)) expanded.delete(index)
    else expanded.add(index)
    set({ expanded })
  },

  openEntry(index: number) {
    const expanded = new Set(get().expanded)
    if (expanded.has(index)) expanded.delete(index)
    else expanded.add(index)
    set({ cursor: index, expanded })
  },

  collapseAll() {
    set({ expanded: new Set() })
  },

  setHoveredEntry(index: number | null) {
    set({ hoveredEntry: index })
  },

  setCursor(index: number | null) {
    set({ cursor: index })
  },

  selectEntry(index: number) {
    set({ pendingSelect: index })
    get().setTab('requests')
  },

  selectEntryInFile(fileId: string, index: number) {
    set({ pendingSelect: index })
    get().setActive(fileId)
    get().setTab('requests')
  },

  clearPendingSelect() {
    set({ pendingSelect: null })
  },
})
