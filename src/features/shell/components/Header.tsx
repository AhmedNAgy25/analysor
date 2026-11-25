import { useState } from 'react'
import { clearAll, loadFiles, removeFile, useStore } from '../../../store/index'
import { Icon } from '../../../shared/ui/icons'
import { UploadButton } from '../../ingest/components/UploadButton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { FileTabs } from './FileTabs'
import { HeaderActions } from './HeaderActions'

export function Header({
  onOpenSecurityAudit,
  onOpenCommandPalette,
  onOpenShortcuts,
  onOpenStorageManager,
  onOpenWhatsNew,
}: {
  onOpenSecurityAudit?: () => void
  onOpenCommandPalette?: () => void
  onOpenShortcuts?: () => void
  onOpenStorageManager?: () => void
  onOpenWhatsNew?: () => void
}) {
  const files = useStore((s) => s.files)
  const loading = useStore((s) => s.loading)

  const [confirmAction, setConfirmAction] = useState<null | 'removeFile' | 'clearAll'>(null)
  const [pendingFileId, setPendingFileId] = useState<string | null>(null)

  return (
    <header className="flex h-10 items-center gap-2 border-b border-border bg-surface px-3 shrink-0 select-none overflow-hidden">
      {/* Brand Header */}
      <div className="flex items-center gap-2 pr-1 shrink-0">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-accent-dim to-accent text-xs font-bold text-white shadow-sm">
          A
        </span>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight text-text">Analysor</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <UploadButton label={loading ? loading.name : 'Upload HAR'} disabled={!!loading} onSelect={loadFiles} />

        {files.length > 1 && (
          <button
            type="button"
            onClick={() => setConfirmAction('clearAll')}
            className="btn-sm h-7 gap-1.5 px-2.5 hover:border-err/60 hover:text-err text-text-faint shrink-0"
          >
            <Icon name="trash" className="w-3 h-3 shrink-0" />
            <span className="leading-none">Clear all</span>
          </button>
        )}
      </div>

      <div className="mx-1 h-4 w-px bg-border/60 shrink-0" />

      {/* Loaded Files Tabs — flex-1 so it shrinks and scrolls, header never wraps */}
      <div className="flex min-w-0 flex-1 items-center overflow-hidden">
        <FileTabs
          onRemoveFile={(id) => {
            setPendingFileId(id)
            setConfirmAction('removeFile')
          }}
        />
      </div>

      {/* Tools & Shortcuts Actions */}
      <HeaderActions
        onOpenSecurityAudit={onOpenSecurityAudit}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenShortcuts={onOpenShortcuts}
        onOpenStorageManager={onOpenStorageManager}
        onOpenWhatsNew={onOpenWhatsNew}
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
