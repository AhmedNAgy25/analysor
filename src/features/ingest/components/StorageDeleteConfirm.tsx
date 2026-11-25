import type { ArchiveItem } from '../../../store/types'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'

export const KEEP_NEWEST = 10

/** What the Storage dialog is about to delete: one capture, or all but the newest. */
export type PendingDelete = { kind: 'archive'; item: ArchiveItem } | { kind: 'prune'; count: number }

interface StorageDeleteConfirmProps {
  pending: PendingDelete | null
  onConfirm: (pending: PendingDelete) => void
  onCancel: () => void
}

function describeDelete(pending: PendingDelete | null): { title: string; message: string } {
  if (pending?.kind === 'prune') {
    const captures = pending.count === 1 ? '1 older capture' : `${pending.count} older captures`
    return {
      title: 'Prune storage',
      message: `Delete ${captures} and keep the newest ${KEEP_NEWEST}? This cannot be undone.`,
    }
  }
  return {
    title: 'Delete capture',
    message: `Delete ${pending?.item.fileName ?? 'this capture'} from storage? This cannot be undone.`,
  }
}

export function StorageDeleteConfirm({ pending, onConfirm, onCancel }: StorageDeleteConfirmProps) {
  return (
    <ConfirmDialog
      open={pending !== null}
      {...describeDelete(pending)}
      variant="danger"
      confirmLabel="Delete"
      onConfirm={() => pending && onConfirm(pending)}
      onCancel={onCancel}
    />
  )
}
