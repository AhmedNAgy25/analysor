import type { NormalizedHar } from './har'
import type { Stats } from '../../summary/lib/stats'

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

let worker: Worker | null = null
function getWorker(): Worker {
  if (!worker) {
    if (typeof Worker === 'undefined') {
      throw new Error('Worker is not supported in this environment')
    }
    worker = new Worker(new URL('./parseWorker.ts', import.meta.url), { type: 'module' })
  }
  return worker
}
let workerSeq = 0

export function parseInWorker(
  text: string,
  fileName: string,
  fileSize: number,
): Promise<{ har: NormalizedHar; stats: Stats; parseMs: number }> {
  return new Promise((resolve, reject) => {
    const w = getWorker()
    const id = ++workerSeq
    const onMessage = (e: MessageEvent<ParseResult | ParseError>) => {
      if (e.data.id !== id) return
      w.removeEventListener('message', onMessage)
      if (e.data.ok) {
        const { har, stats, parseMs } = e.data
        resolve({ har, stats, parseMs })
      } else {
        reject(new Error(e.data.error))
      }
    }
    const onError = (e: ErrorEvent) => {
      w.removeEventListener('message', onMessage)
      reject(new Error(e.message || 'HAR worker failed'))
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError, { once: true })
    w.postMessage({ id, text, fileName, fileSize } satisfies ParseRequest)
  })
}
