import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { filterInSlices } from '../../src/features/requests/lib/filterInSlices'
import { DEFAULT_FILTER, filterEntries } from '../../src/shared/lib/filter'
import { makeEntry } from './helpers'

describe('filterInSlices', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  /** Reading the body of one of these takes 4 ms. */
  const slowEntries = Array.from({ length: 20 }, (_, index) => {
    const entry = makeEntry({ index })
    Object.defineProperty(entry, 'bodyText', {
      get: () => {
        vi.setSystemTime(Date.now() + 4)
        vi.spyOn(performance, 'now').mockReturnValue(Date.now())
        return index % 3 === 0 ? 'Hello World' : 'other'
      },
    })
    return entry
  })
  const filter = { ...DEFAULT_FILTER, q: 'hello' }

  it('finds the same entries as filterEntries, in the same order', () => {
    const done = vi.fn()
    filterInSlices(slowEntries, filter, done)
    vi.runAllTimers()
    expect(done).toHaveBeenCalledTimes(1)
    expect(done).toHaveBeenCalledWith(filterEntries(slowEntries, filter))
    expect(done.mock.calls[0][0]).toHaveLength(7)
  })

  it('gives control back between slices and stops when it is told to', () => {
    const done = vi.fn()
    const stop = filterInSlices(slowEntries, filter, done)
    vi.runOnlyPendingTimers()
    vi.runOnlyPendingTimers()
    expect(done).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(1)
    stop()
    vi.runAllTimers()
    expect(done).not.toHaveBeenCalled()
  })

  it('answers for an empty list too', () => {
    const done = vi.fn()
    filterInSlices([], filter, done)
    vi.runAllTimers()
    expect(done).toHaveBeenCalledWith([])
  })
})
