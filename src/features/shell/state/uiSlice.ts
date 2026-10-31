import { type StateCreator } from 'zustand'
import type { StoreState, UIState, UIActions, Tab } from '../../../store/types'
import { savePreferences, loadPreferences } from '../../../shared/lib/preferences'
import { COLUMNS } from '../../requests/lib/columns'
import { initialTab } from '../lib/tabHash'

export const createUISlice: StateCreator<StoreState, [], [], UIState & UIActions> = (set, get) => ({
  tab: 'summary',
  visibleColumns: ['index', 'method', 'status', 'resource', 'size', 'time', 'timeline'],
  columnWidths: {},
  tourCompleted: false,

  initPreferences() {
    const prefs = loadPreferences()
    set({
      tab: initialTab(prefs.lastTab as Tab),
      visibleColumns: prefs.visibleColumns,
      columnWidths: prefs.columnWidths,
      tourCompleted: prefs.tourCompleted,
      sort: { key: prefs.sortKey as any, dir: prefs.sortDir as 1 | -1 },
    })
  },

  setTab(tab: Tab) {
    savePreferences({ lastTab: tab })
    set({ tab })
  },

  setVisibleColumns(cols: string[]) {
    savePreferences({ visibleColumns: cols })
    set({ visibleColumns: cols })
  },

  setColumnWidth(id: string, width: number) {
    const next = { ...get().columnWidths, [id]: width }
    savePreferences({ columnWidths: next })
    set({ columnWidths: next })
  },

  resetColumns() {
    const defaultCols = COLUMNS.map((c) => c.id)
    savePreferences({ visibleColumns: defaultCols, columnWidths: {} })
    set({ visibleColumns: defaultCols, columnWidths: {} })
  },

  completeTour() {
    savePreferences({ tourCompleted: true })
    set({ tourCompleted: true })
  },
})
