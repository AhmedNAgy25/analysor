import { type StateCreator } from 'zustand'
import type { StoreState, FileState, FileActions, HarFile, StorageStatsInfo } from '../../../store/types'
import { parseHar } from '../lib/har'
import { announce } from '../../../shared/lib/announce'
import { showToast } from '../../../shared/lib/toast'
import { DEFAULT_FILTER } from '../../../shared/lib/filter'
import { computeStats } from '../../summary/lib/stats'
import { parseInWorker } from '../lib/parseClient'
import { redactHarDoc, scanHarForSecrets } from '../../security'
import {
  clearAllHarFilesFromStorage,
  deleteHarFileFromStorage,
  getAllHarFilesFromStorage,
  saveHarFileToStorage,
} from '../lib/storage'
import { decompressFile } from '../lib/decompress'

const SUPPORTED_UPLOAD = /\.(har|json|har\.gz|gz|zip)$/i

let uid = 0

/** One message for both facts: a second announcement would replace the first before it is read. */
function announceLoaded(name: string, secrets: number) {
  const found = secrets > 0 ? ` ${secrets} possible secret${secrets === 1 ? '' : 's'} found.` : ''
  announce(`Loaded ${name}.${found}`)
}

export const createFileSlice: StateCreator<StoreState, [], [], FileState & FileActions> = (set, get) => ({
  files: [],
  loading: null,
  activeId: null,
  compareId: null,
  error: null,
  securityNotice: null,
  storageHydrated: false,
  storageStats: null,
  storageBackend: 'fs',

  async initStorage() {
    if (get().storageHydrated) return
    set({ loading: { id: 'init', name: 'Saved Captures', stage: 'hydrating' } })

    let fsSuccess = false
    try {
      const statsRes = await fetch('/api/storage/stats')
      if (statsRes.ok) {
        const stats = (await statsRes.json()) as StorageStatsInfo
        set({
          storageStats: stats,
          storageBackend: 'fs',
        })
        fsSuccess = true
      }
    } catch {
      // Backend not available (static browser mode)
    }

    if (!fsSuccess) {
      set({ storageBackend: 'idb' })
      try {
        const persistedFiles = await getAllHarFilesFromStorage()
        if (persistedFiles.length > 0) {
          const firstFile = persistedFiles[0]
          const security = scanHarForSecrets(firstFile.har.entries)
          const securityNotice =
            security.totalFindings > 0
              ? { fileId: firstFile.id, fileName: firstFile.name, totalFindings: security.totalFindings }
              : null

          set({
            files: persistedFiles,
            activeId: firstFile.id,
            securityNotice,
            storageHydrated: true,
            loading: null,
          })
        } else {
          set({ storageHydrated: true, loading: null })
        }
      } catch {
        set({ storageHydrated: true, loading: null })
      }
    } else {
      set({ storageHydrated: true, loading: null })
    }

    get().initPreferences()
  },

  async fetchStorageStats() {
    try {
      const res = await fetch('/api/storage/stats')
      if (res.ok) {
        const stats = (await res.json()) as StorageStatsInfo
        set({ storageStats: stats, storageBackend: 'fs' })
      }
    } catch (e) {
      console.warn('Failed to fetch storage stats:', e)
    }
  },

  async loadArchiveFromBackend(id: string) {
    const existing = get().files.find((f) => f.id === id)
    if (existing) {
      get().setActive(id)
      return
    }

    set({ loading: { id, name: id, stage: 'reading' }, error: null })
    try {
      const res = await fetch(`/api/archives/${encodeURIComponent(id)}`)
      if (!res.ok) throw new Error(`Archive '${id}' not found on server (${res.status})`)
      const text = await res.text()
      set({ loading: { id, name: id, stage: 'parsing' } })
      const size = new Blob([text]).size
      const fileName = id.endsWith('.har') ? id : `${id}.har`
      const { har, stats, parseMs } = await parseInWorker(text, fileName, size)
      const hf: HarFile = { id, name: fileName, size, har, stats, parseMs }

      const security = scanHarForSecrets(har.entries)
      const nextNotice =
        security.totalFindings > 0
          ? { fileId: id, fileName, totalFindings: security.totalFindings }
          : get().securityNotice

      const currentFiles = get().files
      set({
        files: [...currentFiles, hf],
        activeId: id,
        loading: null,
        securityNotice: nextNotice,
      })
      showToast(`✓ Opened ${fileName}`, 'success')
      announceLoaded(fileName, security.totalFindings)
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : `Failed to load archive ${id}`,
        loading: null,
      })
      showToast(`Failed to open archive: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
  },

  async pruneStorage(options = { keepCount: 10 }) {
    try {
      const res = await fetch('/api/archives/prune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options),
      })
      if (!res.ok) throw new Error('Failed to prune archives')
      const data = (await res.json()) as { ok: boolean; pruned: string[] }
      await get().fetchStorageStats()
      const prunedSet = new Set(data.pruned)
      const remainingFiles = get().files.filter((f) => !prunedSet.has(f.id))
      const activeId = get().activeId
      const newActiveId = activeId && prunedSet.has(activeId) ? (remainingFiles[0]?.id ?? null) : activeId
      set({ files: remainingFiles, activeId: newActiveId })
      showToast(`✓ Pruned ${data.pruned.length} archive${data.pruned.length === 1 ? '' : 's'}`, 'success')
      return data.pruned
    } catch (err) {
      showToast(`Failed to prune: ${err instanceof Error ? err.message : String(err)}`, 'error')
      return []
    }
  },

  async tagStorageArchive(id: string, tags: string[]) {
    try {
      const res = await fetch(`/api/archives/${encodeURIComponent(id)}/tags`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags }),
      })
      if (!res.ok) throw new Error('Failed to update tags')
      await get().fetchStorageStats()
      showToast('✓ Tags updated', 'success')
    } catch (err) {
      showToast(`Failed to tag archive: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
  },

  async deleteStorageArchive(id: string) {
    try {
      const res = await fetch(`/api/archives/${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete archive')
      await get().fetchStorageStats()
      get().removeFile(id)
    } catch (err) {
      showToast(`Failed to delete archive: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
  },

  async loadFiles(files) {
    // .json covers the Chrome extension's "Analysor JSON" export as well as HAR saved as .json.
    const all = Array.from(files)
    const list = all.filter((f) => SUPPORTED_UPLOAD.test(f.name))
    if (!list.length) {
      set({ error: 'Please choose .har, .json, .har.gz, or .zip files' })
      return
    }
    const skipped = all.filter((f) => !SUPPORTED_UPLOAD.test(f.name)).map((f) => f.name)
    if (skipped.length) showToast(`Skipped unsupported file(s): ${skipped.join(', ')}`, 'error')
    for (const file of list) {
      const parentId = `${Date.now()}-${uid++}`
      set({ loading: { id: parentId, name: file.name, stage: 'reading' }, error: null })
      try {
        const harTexts = await decompressFile(file)
        
        for (const { name, text } of harTexts) {
          let id = harTexts.length > 1 ? `${Date.now()}-${uid++}` : parentId
          set({ loading: { id, name, stage: 'parsing' } })
          
          const size = new Blob([text]).size
          const { har, stats, parseMs } = await parseInWorker(text, name, size)

          // If connected to unified filesystem backend, save to .analysor/archives.
          // The raw text is streamed as the body (no JSON wrapping), so large
          // captures are bounded by disk on the server, not by a body cap.
          if (get().storageBackend === 'fs') {
            try {
              const res = await fetch(`/api/archives?fileName=${encodeURIComponent(name)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: new Blob([text], { type: 'application/json' }),
              })
              if (res.ok) {
                const data = (await res.json()) as { ok: boolean; id: string }
                if (data.id) id = data.id
                void get().fetchStorageStats()
              }
            } catch (err) {
              console.warn('Could not save archive to filesystem backend:', err)
            }
          }

          const hf: HarFile = { id, name, size, har, stats, parseMs }
          void saveHarFileToStorage(hf).catch(() => {})

          const { files: currentFiles, activeId } = get()
          const security = scanHarForSecrets(har.entries)
          const nextNotice =
            security.totalFindings > 0
              ? { fileId: id, fileName: name, totalFindings: security.totalFindings }
              : get().securityNotice

          // The server returns the stored id for a capture it already has
          const isOpen = currentFiles.some((f) => f.id === id)
          set({
            files: isOpen ? currentFiles.map((f) => (f.id === id ? hf : f)) : [...currentFiles, hf],
            activeId: isOpen ? id : (activeId ?? id),
            loading: null,
            securityNotice: nextNotice,
          })
          showToast(isOpen ? `✓ ${name} is already open` : `✓ Loaded ${name}`, 'success')
          announceLoaded(name, security.totalFindings)
        }
      } catch (e) {
        set({
          error: e instanceof Error ? e.message : `Failed to parse ${file.name}`,
          loading: null,
        })
      }
    }
  },

  removeFile(id) {
    const { files, activeId, compareId, securityNotice, storageBackend } = get()
    if (storageBackend === 'fs') {
      fetch(`/api/archives/${encodeURIComponent(id)}`, { method: 'DELETE' })
        .then(() => get().fetchStorageStats())
        .catch(() => {})
    }
    deleteHarFileFromStorage(id)

    const next = files.filter((f) => f.id !== id)
    let nextActive = activeId
    let nextCompare = compareId
    if (nextActive === id) nextActive = next[next.length - 1]?.id ?? null
    if (nextCompare === id) nextCompare = null
    const nextNotice = securityNotice?.fileId === id ? null : securityNotice
    set({ files: next, activeId: nextActive, compareId: nextCompare, securityNotice: nextNotice })
    showToast('File removed', 'info')
  },

  clearAll() {
    const { storageBackend } = get()
    if (storageBackend === 'fs') {
      fetch('/api/archives/prune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keepCount: 0 }),
      })
        .then(() => get().fetchStorageStats())
        .catch(() => {})
    }
    clearAllHarFilesFromStorage()
    set({ files: [], activeId: null, compareId: null, error: null, securityNotice: null })
    showToast('All files cleared', 'info')
  },

  setActive(id) {
    const prev = get().activeId
    if (prev !== id) {
      set({ activeId: id })
      get().setFilter(DEFAULT_FILTER)
    }
  },

  setCompare(id) {
    set({ compareId: id })
  },

  toggleCompare(id) {
    const { compareId, activeId } = get()
    set({ compareId: compareId === id ? null : id, activeId: activeId ?? id })
  },

  clearError() {
    set({ error: null })
  },

  dismissSecurityNotice() {
    set({ securityNotice: null })
  },

  async sanitizeFile(fileId, options = {}) {
    const { inPlace = true, download = false } = options
    const backend = get().storageBackend
    const outcome = { stored: false, backend }
    const file = get().files.find((f) => f.id === fileId)
    if (!file) return outcome

    const redactedRawHar = redactHarDoc(file.har.raw)
    const jsonStr = JSON.stringify(redactedRawHar, null, 2)

    if (download) {
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name.replace(/\.har$/i, '') + '.sanitized.har'
      a.click()
      URL.revokeObjectURL(url)
    }

    if (inPlace) {
      try {
        const newHar = parseHar(jsonStr, file.name, file.size)
        const newStats = computeStats(newHar)
        const updatedFile: HarFile = {
          ...file,
          har: newHar,
          stats: newStats,
        }

        await saveHarFileToStorage(updatedFile)
        set({
          files: get().files.map((f) => (f.id === fileId ? updatedFile : f)),
        })

        // In server (fs) mode the stored archive in .analysor/archives is a
        // second persistent copy: replacing it is what keeps the secrets from
        // coming back when the archive is reopened. The session is already
        // sanitized at this point, so a failed server write is reported as a
        // warning — never as success.
        if (backend === 'fs') {
          try {
            const res = await fetch(`/api/archives/${encodeURIComponent(fileId)}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: new Blob([jsonStr], { type: 'application/json' }),
            })
            if (!res.ok) throw new Error(`Server responded ${res.status}`)
            outcome.stored = true
            void get().fetchStorageStats()
          } catch (e) {
            console.error('Failed to update stored archive:', e)
            showToast(
              'Sanitized in this session only — the stored archive on the server was NOT updated',
              'error',
            )
            return outcome
          }
        } else {
          outcome.stored = true
        }

        if (download) {
          showToast(backend === 'fs' ? '✓ Sanitized copy downloaded; stored archive updated' : '✓ Sanitized copy downloaded', 'success')
        } else {
          showToast('✓ File sanitized', 'success')
        }
      } catch (e) {
        console.error('Failed to sanitize file in place:', e)
        showToast('Failed to sanitize file', 'error')
      }
    } else if (download) {
      showToast('✓ Sanitized copy downloaded', 'success')
    }
    return outcome
  },
})
