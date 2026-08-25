import { useState } from 'react'
import { clearAll, loadFiles, removeFile, useStore } from '../../store/index'
import { Icon } from '../shared/ui'
import { UploadButton } from '../shared/UploadButton'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import { FileTabs } from './FileTabs'
import { HeaderActions } from './HeaderActions'

export function Header({
  onOpenSecurityAudit,
  onOpenCommandPalette,
  onOpenShortcuts,
}: {
  onOpenSecurityAudit?: () => void
  onOpenCommandPalette?: () => void
  onOpenShortcuts?: () => void
}) {
  const files = useStore((s) => s.files)
  const loading = useStore((s) => s.loading)

  const [confirmAction, setConfirmAction] = useState<null | 'removeFile' | 'clearAll'>(null)
  const [pendingFileId, setPendingFileId] = useState<string | null>(null)

  return (
    <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-1.5 shrink-0 select-none">
      {/* Brand Header */}
      <div className="flex items-center gap-2 pr-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-accent-dim to-accent text-xs font-bold text-white shadow-sm">
          A
        </span>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight text-text">Analysor</span>
      </div>

      <UploadButton label={loading ? loading.name : 'Upload HAR'} disabled={!!loading} onSelect={loadFiles} />

      {files.length > 1 && (
        <button
          type="button"
          onClick={() => setConfirmAction('clearAll')}
          className="btn-sm touch-target flex items-center gap-1 hover:border-err/60 hover:text-err text-text-faint"
        >
          <Icon name="trash" className="w-3 h-3" />
          Clear all
        </button>
      )}

      <div className="mx-1 h-4 w-px bg-border/60" />

      {/* Loaded Files Tabs */}
      <FileTabs
        onRemoveFile={(id) => {
          setPendingFileId(id)
          setConfirmAction('removeFile')
        }}
      />

      {/* Tools & Shortcuts Actions */}
      <HeaderActions
        onOpenSecurityAudit={onOpenSecurityAudit}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenShortcuts={onOpenShortcuts}
      />

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === 'clearAll' ? 'Clear all files' : 'Remove file'}
        message={
          confirmAction === 'clearAll'
            ? 'Are you sure you want to remove all files? This will clear them from memory and storage.'
            : 'Are you sure you want to remove this file? It will be deleted from memory and storage.'
        }
        variant="danger"
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmAction === 'clearAll') {
            clearAll()
          } else if (confirmAction === 'removeFile' && pendingFileId) {
            removeFile(pendingFileId)
          }
          setConfirmAction(null)
          setPendingFileId(null)
        }}
        onCancel={() => {
          setConfirmAction(null)
          setPendingFileId(null)
        }}
      />
    </header>
  )
}
