import { describe, expect, it, beforeEach } from 'vitest'
import { setTab, useStore, setVisibleColumns, setColumnWidth, resetColumns, completeTour } from '../../src/store'

describe('uiSlice & shell state', () => {
  beforeEach(() => {
    setTab('summary')
    resetColumns()
  })

  it('switches tabs correctly', () => {
    expect(useStore.getState().tab).toBe('summary')
    setTab('requests')
    expect(useStore.getState().tab).toBe('requests')
    setTab('waterfall')
    expect(useStore.getState().tab).toBe('waterfall')
    setTab('diff')
    expect(useStore.getState().tab).toBe('diff')
  })

  it('manages visible columns', () => {
    setVisibleColumns(['index', 'status'])
    expect(useStore.getState().visibleColumns).toEqual(['index', 'status'])
    resetColumns()
    expect(useStore.getState().visibleColumns.length).toBeGreaterThan(2)
  })

  it('updates column widths', () => {
    setColumnWidth('status', 120)
    expect(useStore.getState().columnWidths['status']).toBe(120)
  })

  it('records tour completion', () => {
    completeTour()
    expect(useStore.getState().tourCompleted).toBe(true)
  })
})
