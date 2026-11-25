import { Trash2, Tag, Play, Plus } from 'lucide-react'
import type { ArchiveItem } from '../../../store/types'
import { formatBytes } from '../../../shared/lib/format'

export interface ArchiveListItemProps {
  item: ArchiveItem
  activeTagId: string | null
  tagInput: string
  onSetActiveTagId: (id: string | null) => void
  onSetTagInput: (val: string) => void
  onAddTag: (id: string, currentTags: string[]) => Promise<void>
  onRemoveTag: (id: string, currentTags: string[], tag: string) => Promise<void>
  onOpen: (id: string) => Promise<void>
  onDelete: (id: string) => void
}

export function ArchiveListItem({
  item,
  activeTagId,
  tagInput,
  onSetActiveTagId,
  onSetTagInput,
  onAddTag,
  onRemoveTag,
  onOpen,
  onDelete,
}: ArchiveListItemProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2 transition-colors">
      <div className="flex flex-col min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-xs text-text truncate max-w-sm">{item.fileName}</span>
          <span className="font-mono text-[10px] text-text-faint truncate">{item.id}</span>
        </div>
        <div className="flex items-center gap-3 text-[10.5px] text-text-dim mt-0.5">
          <span>{formatBytes(item.fileSizeBytes)}</span>
          <span>·</span>
          <span>{item.entryCount} reqs</span>
          <span>·</span>
          <span>{new Date(item.capturedAt).toLocaleDateString()}</span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap items-center gap-1 mt-1.5">
          {item.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded bg-surface-3 border border-border px-1.5 py-0.2 text-[9.5px] font-mono text-text-dim"
            >
              <Tag className="h-2.5 w-2.5" />
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(item.id, item.tags, tag)}
                className="hover:text-err text-text-faint ml-0.5"
                title="Remove tag"
              >
                ×
              </button>
            </span>
          ))}

          {activeTagId === item.id ? (
            <span className="inline-flex items-center gap-1">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => onSetTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void onAddTag(item.id, item.tags)
                  if (e.key === 'Escape') {
                    // Cancel the tag only; without this the dialog would close too
                    e.preventDefault()
                    onSetActiveTagId(null)
                  }
                }}
                placeholder="tag name..."
                autoFocus
                className="h-5 rounded border border-accent bg-surface px-1.5 text-[10px] outline-none"
              />
              <button
                type="button"
                onClick={() => onAddTag(item.id, item.tags)}
                className="text-[10px] text-accent hover:underline"
              >
                Save
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSetActiveTagId(item.id)
                onSetTagInput('')
              }}
              className="inline-flex items-center gap-0.5 text-[10px] text-text-faint hover:text-accent cursor-pointer"
            >
              <Plus className="h-2.5 w-2.5" /> Tag
            </button>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onOpen(item.id)}
          className="btn-sm-accent h-7 gap-1 px-2 text-[11px] font-medium cursor-pointer"
          title="Load archive into viewer"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>Open</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="btn-sm h-7 w-7 justify-center p-0 text-text-faint hover:border-err/60 hover:text-err cursor-pointer"
          title="Delete archive permanently"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
