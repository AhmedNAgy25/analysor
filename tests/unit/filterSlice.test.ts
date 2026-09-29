import { describe, expect, it, beforeEach } from 'vitest'
import { useStore, setFilter, jumpToFilter, setSort, toggleExpand, collapseAll, selectEntry } from '../../src/store'
import { DEFAULT_FILTER } from '../../src/shared/lib/filter'

describe('filterSlice state management', () => {
  beforeEach(() => {
    setFilter(DEFAULT_FILTER)
    collapseAll()
  })

  it('updates filter state', () => {
    setFilter({ ...DEFAULT_FILTER, search: 'api/v1' })
    expect(useStore.getState().filter.search).toBe('api/v1')
  })

  it('jumps to filter preset and switches tab to requests', () => {
    jumpToFilter({ errorsOnly: true })
    expect(useStore.getState().filter.errorsOnly).toBe(true)
    expect(useStore.getState().tab).toBe('requests')
  })

  it('updates sorting configuration', () => {
    setSort('time', -1)
    expect(useStore.getState().sort).toEqual({ key: 'time', dir: -1 })
  })

  it('manages entry expanded set', () => {
    toggleExpand(5)
    expect(useStore.getState().expanded.has(5)).toBe(true)
    toggleExpand(5)
    expect(useStore.getState().expanded.has(5)).toBe(false)

    toggleExpand(1)
    toggleExpand(2)
    expect(useStore.getState().expanded.size).toBe(2)
    collapseAll()
    expect(useStore.getState().expanded.size).toBe(0)
  })

  it('manages filterDevNoise toggle', () => {
    expect(useStore.getState().filterDevNoise).toBe(true)
    useStore.getState().toggleDevNoise()
    expect(useStore.getState().filterDevNoise).toBe(false)
    useStore.getState().setFilterDevNoise(true)
    expect(useStore.getState().filterDevNoise).toBe(true)
  })

  it('sets pending select and transitions tab to requests', () => {
    selectEntry(42)
    expect(useStore.getState().pendingSelect).toBe(42)
    expect(useStore.getState().tab).toBe('requests')
  })
})
