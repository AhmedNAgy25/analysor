import type { HarFile } from '../../../store/types'

const DB_NAME = 'har_visualizer_db'
const DB_VERSION = 1
const STORE_NAME = 'har_files'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment'))
      return
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }

    request.onerror = (event) => {
      dbPromise = null
      reject((event.target as IDBOpenDBRequest).error || new Error('Failed to open IndexedDB'))
    }
  })

  return dbPromise
}

export async function saveHarFileToStorage(file: HarFile): Promise<void> {
  try {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(file)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error || new Error(`Failed to save HAR "${file.name}" to storage`))
    })
  } catch (err) {
    console.warn('Storage save failed:', err)
  }
}

export async function getAllHarFilesFromStorage(): Promise<HarFile[]> {
  try {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.getAll()
      request.onsuccess = () => resolve(request.result || [])
      request.onerror = () => reject(request.error || new Error('Failed to fetch HAR files from storage'))
    })
  } catch (err) {
    console.warn('Storage load failed:', err)
    return []
  }
}

export async function deleteHarFileFromStorage(id: string): Promise<void> {
  try {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.delete(id)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error || new Error(`Failed to delete HAR "${id}" from storage`))
    })
  } catch (err) {
    console.warn('Storage delete failed:', err)
  }
}

export async function clearAllHarFilesFromStorage(): Promise<void> {
  try {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.clear()
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error || new Error('Failed to clear storage'))
    })
  } catch (err) {
    console.warn('Storage clear failed:', err)
  }
}
