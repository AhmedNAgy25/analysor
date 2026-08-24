import type { NormalizedHar } from './har'
import type { Stats } from './stats'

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

const worker = new Worker(new URL('./parseWorker.ts', import.meta.url), { type: 'module' })
let workerSeq = 0

export function parseInWorker(
  text: string,
  fileName: string,
  fileSize: number,
): Promise<{ har: NormalizedHar; stats: Stats; parseMs: number }> {
  return new Promise((resolve, reject) => {
    const id = ++workerSeq
    const onMessage = (e: MessageEvent<ParseResult | ParseError>) => {
      if (e.data.id !== id) return
      worker.removeEventListener('message', onMessage)
      if (e.data.ok) {
        const { har, stats, parseMs } = e.data
        resolve({ har, stats, parseMs })
      } else {
        reject(new Error(e.data.error))
      }
    }
    const onError = (e: ErrorEvent) => {
      worker.removeEventListener('message', onMessage)
      reject(new Error(e.message || 'HAR worker failed'))
    }
    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError, { once: true })
    worker.postMessage({ id, text, fileName, fileSize } satisfies ParseRequest)
  })
}
