import { type StateCreator } from 'zustand'
import type { StoreState, FileState, FileActions, HarFile } from '../types'
import { parseHar } from '../../lib/har'
import { showToast } from '../../lib/toast'
import { computeStats, DEFAULT_FILTER } from '../../lib/stats'

import { parseInWorker } from '../../lib/parseClient'
import { redactHarDoc, scanHarForSecrets } from '../../lib/security'
import {
  clearAllHarFilesFromStorage,
  deleteHarFileFromStorage,
  getAllHarFilesFromStorage,
  saveHarFileToStorage,
} from '../../lib/storage'
import { decompressFile } from '../../lib/decompress'

let uid = 0

export const createFileSlice: StateCreator<StoreState, [], [], FileState & FileActions> = (set, get) => ({
  files: [],
  loading: null,
  activeId: null,
  compareId: null,
  error: null,
  securityNotice: null,
  storageHydrated: false,

  async initStorage() {
    if (get().storageHydrated) return
    set({ loading: { id: 'init', name: 'Saved Captures', stage: 'hydrating' } })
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
        set({
          storageHydrated: true,
          loading: null,
        })
      }
    } catch {
      set({
        storageHydrated: true,
        loading: null,
      })
    }
    
    // Also hydrate preferences by calling the UI slice action
    get().initPreferences()
  },

  async loadFiles(files) {
    const list = Array.from(files).filter((f) =>
      /\.(har|har\.gz|gz|zip)$/i.test(f.name.toLowerCase())
    )
    if (!list.length) {
      set({ error: 'Please choose .har, .har.gz, or .zip files' })
      return
    }
    for (const file of list) {
      const parentId = `${Date.now()}-${uid++}`
      set({ loading: { id: parentId, name: file.name, stage: 'reading' }, error: null })
      try {
        const harTexts = await decompressFile(file)
        
        for (const { name, text } of harTexts) {
          const id = harTexts.length > 1 ? `${Date.now()}-${uid++}` : parentId
          set({ loading: { id, name, stage: 'parsing' } })
          
          const size = new Blob([text]).size
          const { har, stats, parseMs } = await parseInWorker(text, name, size)
          const hf: HarFile = { id, name, size, har, stats, parseMs }

          await saveHarFileToStorage(hf)

          const { files: currentFiles, activeId } = get()
          const security = scanHarForSecrets(har.entries)
          const nextNotice =
            security.totalFindings > 0
              ? { fileId: id, fileName: name, totalFindings: security.totalFindings }
              : get().securityNotice

          set({
            files: [...currentFiles, hf],
            activeId: activeId ?? id,
            loading: null,
            securityNotice: nextNotice,
          })
          showToast(`✓ Loaded ${name}`, 'success')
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
    const { files, activeId, compareId, securityNotice } = get()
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
    const file = get().files.find((f) => f.id === fileId)
    if (!file) return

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
        if (download) {
          showToast('✓ Sanitized copy downloaded', 'success')
        } else {
          showToast('✓ File sanitized', 'success')
        }
      } catch (e) {
        console.error('Failed to sanitize file in place:', e)
      }
    } else if (download) {
      showToast('✓ Sanitized copy downloaded', 'success')
    }
  },
})
