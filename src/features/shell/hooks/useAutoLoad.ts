import { useEffect, useRef } from 'react'
import { useStore } from '../../../store'
import { showToast } from '../../../shared/lib/toast'

export function useAutoLoadArchive(): void {
  const loadFiles = useStore((s) => s.loadFiles)
  const storageHydrated = useStore((s) => s.storageHydrated)
  const files = useStore((s) => s.files)
  const setActive = useStore((s) => s.setActive)
  const handledRef = useRef(false)

  useEffect(() => {
    if (!storageHydrated || handledRef.current) return

    const params = new URLSearchParams(window.location.search)
    const archiveParam = params.get('archive')
    const fileParam = params.get('file')
    const target = archiveParam || fileParam

    if (!target) return
    handledRef.current = true

    // Check if archive is already in store
    const existing = files.find(
      (f) => f.id === target || f.name === target || f.name.replace(/\.har$/i, '') === target,
    )
    if (existing) {
      setActive(existing.id)
      return
    }

    // Fetch archive from API endpoint
    const url = `/api/archives/${encodeURIComponent(target)}`
    fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Archive not found (${res.status})`)
        }
        return res.blob()
      })
      .then((blob) => {
        const fileName = target.endsWith('.har') ? target : `${target}.har`
        const file = new File([blob], fileName, { type: 'application/json' })
        return loadFiles([file])
      })
      .catch((err) => {
        console.error('Analysor auto-load archive error:', err)
        showToast(`Failed to load archive "${target}": ${err instanceof Error ? err.message : 'Unknown error'}`, 'error')
      })
  }, [storageHydrated, files, setActive, loadFiles])
}
