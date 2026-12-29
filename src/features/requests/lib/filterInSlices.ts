import { entryMatcher, type FilterState } from '../../../shared/lib/filter'
import type { NormalizedEntry } from '../../../shared/types/har'

/** Short enough that a keystroke is painted in the next frame or two. */
const SLICE_MS = 10

/**
 * Filters like `filterEntries`, but lets the browser handle input and paint after every few
 * milliseconds of work. Returns a function that stops it; `done` is not called after that.
 */
export function filterInSlices(
  entries: NormalizedEntry[],
  filter: FilterState,
  done: (matches: NormalizedEntry[]) => void,
): () => void {
  const isMatch = entryMatcher(filter)
  const matches: NormalizedEntry[] = []
  let next = 0
  const slice = () => {
    const end = performance.now() + SLICE_MS
    while (next < entries.length && performance.now() < end) {
      const e = entries[next++]
      if (isMatch(e)) matches.push(e)
    }
    if (next < entries.length) timer = setTimeout(slice)
    else done(matches)
  }
  let timer = setTimeout(slice)
  return () => clearTimeout(timer)
}
