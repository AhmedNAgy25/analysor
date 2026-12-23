import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTER, filterEntries } from '../../src/shared/lib/filter'
import { makeEntry } from './helpers'

describe('filterEntries cacheStatus', () => {
  const entries = [
    makeEntry({ index: 0, status: 200, transferSize: 0, error: '' }), // cache hit
    makeEntry({ index: 1, status: 304, transferSize: 120, error: '' }), // conditional 304 hit
    makeEntry({ index: 2, status: 200, transferSize: 1024, error: '' }), // cache miss
    makeEntry({ index: 3, status: 0, transferSize: 0, error: 'net::ERR_FAILED' }), // failed with error
    makeEntry({ index: 4, status: 0, transferSize: 0, error: '' }), // failed with status 0 only
    makeEntry({ index: 5, status: 200, transferSize: 0, error: 'ERR_ABORTED' }), // error with status 200
    makeEntry({ index: 6, status: 0, transferSize: 512, error: '' }), // status 0 with nonzero transfer
  ]

  it('excludes failed requests (status 0 or error) from cache hits', () => {
    const matched = filterEntries(entries, { ...DEFAULT_FILTER, cacheStatus: 'hit' })
    expect(matched.map((e) => e.index)).toEqual([0, 1])
  })

  it('excludes failed requests (status 0 or error) from cache misses', () => {
    const matched = filterEntries(entries, { ...DEFAULT_FILTER, cacheStatus: 'miss' })
    expect(matched.map((e) => e.index)).toEqual([2])
  })

  it('keeps 304 filter matching status 304 entries', () => {
    const matched = filterEntries(entries, { ...DEFAULT_FILTER, cacheStatus: '304' })
    expect(matched.map((e) => e.index)).toEqual([1])
  })
})
