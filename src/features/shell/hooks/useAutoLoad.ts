import { useEffect, useRef } from 'react'
import { useStore } from '../../../store'

/**
 * Opens the archive named by `?archive=` (or `?file=`) once storage is ready.
 * It reuses `loadArchiveFromBackend`, which reads the stored copy without
 * POSTing it back, so following a link never creates a duplicate archive.
 */
export function useAutoLoadArchive(): void {
  const loadArchiveFromBackend = useStore((s) => s.loadArchiveFromBackend)
  const storageHydrated = useStore((s) => s.storageHydrated)
  const files = useStore((s) => s.files)
  const setActive = useStore((s) => s.setActive)
  const handledRef = useRef(false)

  useEffect(() => {
    if (!storageHydrated || handledRef.current) return

    const params = new URLSearchParams(window.location.search)
    const target = params.get('archive') || params.get('file')
    if (!target) return
    handledRef.current = true

    const existing = files.find(
      (f) => f.id === target || f.name === target || f.name.replace(/\.har$/i, '') === target,
    )
    if (existing) {
      setActive(existing.id)
      return
    }

    // Errors are reported by loadArchiveFromBackend through the store and a toast.
    void loadArchiveFromBackend(target)
  }, [storageHydrated, files, setActive, loadArchiveFromBackend])
}
