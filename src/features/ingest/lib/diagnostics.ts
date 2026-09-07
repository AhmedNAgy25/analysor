import { getAllHarFilesFromStorage } from './storage'
import type { HarFile } from '../../../store/types'

export interface StorageEstimateInfo {
  quotaBytes: number | null
  usageBytes: number | null
}

export interface IndexedDbInfo {
  dbName: string
  version: number
  fileCount: number
  totalBytes: number
  files: Array<{
    id: string
    name: string
    size: number
    parseMs: number
    entryCount: number
  }>
  estimate: StorageEstimateInfo
}

export interface LocalStorageItem {
  key: string
  value: string
  sizeBytes: number
}

export interface LocalStorageInfo {
  itemCount: number
  totalBytes: number
  items: LocalStorageItem[]
}

export interface WorkerDiagnosticsInfo {
  workerScript: string
  status: 'Active / Idle'
  activeWorkerCount: number
  jsHeapSizeLimit?: number
  totalJSHeapSize?: number
  usedJSHeapSize?: number
}

export interface SystemDiagnostics {
  indexedDb: IndexedDbInfo
  localStorage: LocalStorageInfo
  worker: WorkerDiagnosticsInfo
  timestamp: string
}

export async function getSystemDiagnostics(): Promise<SystemDiagnostics> {
  // 1. IndexedDB Diagnostics
  let idbFiles: HarFile[] = []
  try {
    idbFiles = await getAllHarFilesFromStorage()
  } catch {
    idbFiles = []
  }

  const idbTotalBytes = idbFiles.reduce((acc, f) => acc + f.size, 0)

  let estimate: StorageEstimateInfo = { quotaBytes: null, usageBytes: null }
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate()
      estimate = {
        quotaBytes: est.quota ?? null,
        usageBytes: est.usage ?? null,
      }
    } catch {
      /* ignore */
    }
  }

  const indexedDbInfo: IndexedDbInfo = {
    dbName: 'har_visualizer_db',
    version: 1,
    fileCount: idbFiles.length,
    totalBytes: idbTotalBytes,
    files: idbFiles.map((f) => ({
      id: f.id,
      name: f.name,
      size: f.size,
      parseMs: f.parseMs,
      entryCount: f.har.entries.length,
    })),
    estimate,
  }

  // 2. LocalStorage Diagnostics
  const lsItems: LocalStorageItem[] = []
  let lsTotalBytes = 0

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key && key.startsWith('analysor-')) {
          const value = window.localStorage.getItem(key) || ''
          const sizeBytes = (key.length + value.length) * 2
          lsItems.push({ key, value, sizeBytes })
          lsTotalBytes += sizeBytes
        }
      }
    } catch {
      /* ignore */
    }
  }

  const localStorageInfo: LocalStorageInfo = {
    itemCount: lsItems.length,
    totalBytes: lsTotalBytes,
    items: lsItems,
  }

  // 3. Worker & Memory Diagnostics
  const perfMemory = (performance as unknown as { memory?: { jsHeapSizeLimit: number; totalJSHeapSize: number; usedJSHeapSize: number } }).memory

  const workerInfo: WorkerDiagnosticsInfo = {
    workerScript: 'src/lib/parseWorker.ts',
    status: 'Active / Idle',
    activeWorkerCount: 1,
    jsHeapSizeLimit: perfMemory?.jsHeapSizeLimit,
    totalJSHeapSize: perfMemory?.totalJSHeapSize,
    usedJSHeapSize: perfMemory?.usedJSHeapSize,
  }

  return {
    indexedDb: indexedDbInfo,
    localStorage: localStorageInfo,
    worker: workerInfo,
    timestamp: new Date().toLocaleTimeString(),
  }
}
