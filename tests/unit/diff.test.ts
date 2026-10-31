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

describe('diff matching across releases', () => {
  const at = (index: number, url: string, over: Partial<Parameters<typeof makeEntry>[0]> = {}) =>
    makeEntry({ index, url: { protocol: 'https', host: 'app.example.com', port: '', pathname: new URL(url).pathname, search: new URL(url).search, full: url }, time: 200, transferSize: 2000, ...over })

  it('pairs the same endpoint even when a cache-buster parameter differs', () => {
    const d = diffHars([at(0, 'https://app.example.com/api/user?_rsc=1111&page=2')], [at(0, 'https://app.example.com/api/user?_rsc=9999&page=2')])
    expect(d.added).toEqual([])
    expect(d.removed).toEqual([])
  })

  it('keeps meaningful parameters in the match key', () => {
    const d = diffHars([at(0, 'https://app.example.com/api/user?page=1')], [at(0, 'https://app.example.com/api/user?page=2')])
    expect(d.added).toHaveLength(1)
    expect(d.removed).toHaveLength(1)
  })

  it('ignores run-to-run jitter but reports a real latency regression', () => {
    const base = [at(0, 'https://app.example.com/api/a'), at(1, 'https://app.example.com/api/b')]
    const next = [at(0, 'https://app.example.com/api/a', { time: 230, transferSize: 2010 }), at(1, 'https://app.example.com/api/b', { time: 1900 })]
    expect(diffHars(base, next).changed.map((c) => c.key)).toEqual(['GET https://app.example.com/api/b'])
  })
})
