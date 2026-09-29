import { parseArchive, type NormalizedHar } from './har'
import { computeStats, type Stats } from '../../summary/lib/stats'

interface ParseRequest {
  id: number
  text: string
  fileName: string
  fileSize: number
}

interface ParseResult {
  id: number
  ok: true
  har: NormalizedHar
  stats: Stats
  parseMs: number
}

interface ParseError {
  id: number
  ok: false
  error: string
}

interface WorkerScope {
  postMessage: (msg: ParseResult | ParseError) => void
}

const ctx = self as unknown as WorkerScope

self.addEventListener('message', (e: MessageEvent<ParseRequest>) => {
  const { id, text, fileName, fileSize } = e.data
  const t0 = performance.now()
  try {
    const har = parseArchive(text, fileName, fileSize)
    const stats = computeStats(har)
    const parseMs = Math.round(performance.now() - t0)
    ctx.postMessage({ id, ok: true, har, stats, parseMs })
  } catch (err) {
    ctx.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : `Failed to parse "${fileName}"`,
    })
  }
})
