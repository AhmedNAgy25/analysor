import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { diffHars, diffRowKey } from '../../src/features/compare/lib/diff'
import { parseHar } from '../../src/features/ingest/lib/har'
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

describe('diffRowKey', () => {
  const load = (name: string) =>
    parseHar(readFileSync(`sample-hars/${name}`, 'utf8'), name, 1).entries

  it('gives every row a unique key even when requests repeat', () => {
    const d = diffHars(load('nezuko-system.vercel.app-base.har'), load('nezuko-system.vercel.app-baseEmp.har'))
    for (const section of [d.added, d.removed, d.changed]) {
      const keys = section.map(diffRowKey)
      expect(new Set(keys).size).toBe(keys.length)
    }
    // The method+URL key alone does collide in this capture, which is the bug being guarded.
    const urlKeys = d.removed.map((r) => r.key)
    expect(new Set(urlKeys).size).toBeLessThan(urlKeys.length)
  })
})
