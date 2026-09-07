import { describe, expect, it } from 'vitest'
import { diffHars } from '../../src/features/compare/lib/diff'
import { makeEntry } from './helpers'

describe('diffHars', () => {
  it('reports added, removed and changed entries', () => {
    const a = [
      makeEntry({ index: 0, method: 'GET', status: 200, time: 10, transferSize: 100 }),
      makeEntry({ index: 1, method: 'POST', status: 200, time: 20, transferSize: 200 }),
      makeEntry({ index: 2, method: 'DELETE', status: 200, time: 30, transferSize: 300 }),
    ]
    const b = [
      makeEntry({ index: 0, method: 'GET', status: 200, time: 10, transferSize: 100 }),
      makeEntry({ index: 1, method: 'POST', status: 500, time: 20, transferSize: 200 }),
      makeEntry({ index: 3, method: 'PUT', status: 200, time: 40, transferSize: 400 }),
    ]
    const { added, removed, changed } = diffHars(a, b)
    expect(added.map((d) => d.key)).toEqual(['PUT https://example.com/'])
    expect(removed.map((d) => d.key)).toEqual(['DELETE https://example.com/'])
    expect(changed.map((d) => d.key)).toEqual(['POST https://example.com/'])
  })

  it('returns empty diffs for identical captures', () => {
    const e = makeEntry()
    const { added, removed, changed } = diffHars([e], [makeEntry()])
    expect(added).toEqual([])
    expect(removed).toEqual([])
    expect(changed).toEqual([])
  })
})
