import { describe, expect, it } from 'vitest'
import { sortEntries } from '../../src/features/requests/lib/requests'
import { makeEntry } from './helpers'

const entries = [
  makeEntry({ index: 0, method: 'GET', status: 200, time: 50, transferSize: 500, url: { ...makeEntry().url, host: 'b.com' } }),
  makeEntry({ index: 1, method: 'POST', status: 404, time: 10, transferSize: 1000, url: { ...makeEntry().url, host: 'a.com' } }),
  makeEntry({ index: 2, method: 'GET', status: 500, time: 100, transferSize: 100, url: { ...makeEntry().url, host: 'c.com' } }),
]

describe('sortEntries', () => {
  it('sorts by index by default', () => {
    expect(sortEntries(entries, 'index', 1).map((e) => e.index)).toEqual([0, 1, 2])
  })

  it('sorts by status ascending/descending', () => {
    expect(sortEntries(entries, 'status', 1).map((e) => e.status)).toEqual([200, 404, 500])
    expect(sortEntries(entries, 'status', -1).map((e) => e.status)).toEqual([500, 404, 200])
  })

  it('sorts by time and size', () => {
    expect(sortEntries(entries, 'time', 1).map((e) => e.time)).toEqual([10, 50, 100])
    expect(sortEntries(entries, 'size', -1).map((e) => e.transferSize)).toEqual([1000, 500, 100])
  })

  it('sorts by host', () => {
    expect(sortEntries(entries, 'host', 1).map((e) => e.url.host)).toEqual(['a.com', 'b.com', 'c.com'])
  })

  it('sorts by method', () => {
    expect(sortEntries(entries, 'method', 1).map((e) => e.method)).toEqual(['GET', 'GET', 'POST'])
  })

  it('does not mutate the input', () => {
    const before = entries.map((e) => e.index)
    sortEntries(entries, 'time', 1)
    expect(entries.map((e) => e.index)).toEqual(before)
  })
})
