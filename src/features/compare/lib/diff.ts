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

/**
 * Query parameters whose value changes on every request without changing the
 * resource (Next.js `_rsc`, jQuery `_`, generic cache-busters). They are left out
 * of the match key so the same endpoint pairs up across two captures.
 */
const VOLATILE_PARAMS = new Set(['_rsc', '_', '_t', '_ts', 'cb', 'cachebust', 'cachebuster', 'cache_buster', 'nocache', 'rnd', 'rand', 'timestamp'])

/** `METHOD url` with cache-buster parameters removed; other parameters keep their order. */
export function diffMatchKey(e: NormalizedEntry): string {
  try {
    const u = new URL(e.url.full)
    const kept = [...u.searchParams].filter(([k]) => !VOLATILE_PARAMS.has(k.toLowerCase()))
    const query = kept.length ? `?${new URLSearchParams(kept).toString()}` : ''
    return `${e.method} ${u.origin}${u.pathname}${query}`
  } catch {
    return `${e.method} ${e.url.full}`
  }
}

/** Thresholds below which a difference is treated as run-to-run noise, not a change. */
export const CHANGE_THRESHOLDS = { timeMs: 100, timeRatio: 0.25, bytes: 512, bytesRatio: 0.1 }

function exceeds(a: number, b: number, abs: number, ratio: number): boolean {
  const delta = Math.abs(b - a)
  return delta >= abs && delta >= ratio * Math.max(Math.abs(a), 1)
}

/** True when a matched pair differs enough to report: status, or a material time/size shift. */
export function isMeaningfulChange(a: NormalizedEntry, b: NormalizedEntry): boolean {
  const t = CHANGE_THRESHOLDS
  return a.status !== b.status || exceeds(a.time, b.time, t.timeMs, t.timeRatio) || exceeds(a.transferSize, b.transferSize, t.bytes, t.bytesRatio)
}

function mapByKey(entries: NormalizedEntry[]): Map<string, NormalizedEntry[]> {
  const m = new Map<string, NormalizedEntry[]>()
  for (const e of entries) {
    const key = diffMatchKey(e)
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
      if (isMeaningfulChange(x, y)) {
        changed.push({ key, a: x, b: y })
      }
    }
  }
  return { added: sortByKey(added), removed: sortByKey(removed), changed: sortByKey(changed) }
}
