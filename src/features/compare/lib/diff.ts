import type { NormalizedEntry } from '../../../shared/types/har'

export interface DiffEntry {
  key: string
  a?: NormalizedEntry
  b?: NormalizedEntry
}

/**
 * Stable React key for a diff row. `key` (method + URL) repeats whenever a
 * request repeats, but each entry appears in at most one row per side.
 */
export function diffRowKey(d: DiffEntry): string {
  return `${d.a?.index ?? '-'}:${d.b?.index ?? '-'}`
}

export interface DiffResult {
  added: DiffEntry[]
  removed: DiffEntry[]
  changed: DiffEntry[]
}

function mapByKey(entries: NormalizedEntry[]): Map<string, NormalizedEntry[]> {
  const m = new Map<string, NormalizedEntry[]>()
  for (const e of entries) {
    const key = `${e.method} ${e.url.full}`
    const arr = m.get(key)
    if (arr) arr.push(e)
    else m.set(key, [e])
  }
  return m
}

const sortByKey = (list: DiffEntry[]) => list.sort((a, b) => a.key.localeCompare(b.key))

export function diffHars(a: NormalizedEntry[], b: NormalizedEntry[]): DiffResult {
  const am = mapByKey(a)
  const bm = mapByKey(b)
  const added: DiffEntry[] = []
  const removed: DiffEntry[] = []
  const changed: DiffEntry[] = []
  const keys = new Set([...am.keys(), ...bm.keys()])
  for (const key of keys) {
    const al = am.get(key)
    const bl = bm.get(key)
    if (!al) {
      for (const e of bl ?? []) added.push({ key, b: e })
      continue
    }
    if (!bl) {
      for (const e of al) removed.push({ key, a: e })
      continue
    }
    const n = Math.max(al.length, bl.length)
    for (let i = 0; i < n; i++) {
      const x = al[i]
      const y = bl[i]
      if (!x) {
        added.push({ key, b: y })
        continue
      }
      if (!y) {
        removed.push({ key, a: x })
        continue
      }
      if (x.status !== y.status || x.transferSize !== y.transferSize || x.time !== y.time) {
        changed.push({ key, a: x, b: y })
      }
    }
  }
  return { added: sortByKey(added), removed: sortByKey(removed), changed: sortByKey(changed) }
}
