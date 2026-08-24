import { useState, type DragEvent } from 'react'
import { loadFiles } from '../../store'
import { cx } from '../../lib/cx'
import { Icon } from '../shared/ui'
import { UploadButton } from '../shared/UploadButton'

export function DropZone() {
  const [over, setOver] = useState(false)

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    if (e.dataTransfer.files?.length) void loadFiles(e.dataTransfer.files)
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 select-none">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cx(
          'flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 transition-all text-center max-w-md w-full',
          over ? 'border-accent bg-accent-dim/15 scale-[1.01]' : 'border-border bg-surface shadow-lg',
        )}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 border border-border">
          <Icon name="upload" className="h-7 w-7 text-accent" />
        </div>

        <div className="flex flex-col items-center gap-1">
          <h3 className="text-base font-semibold text-text">Drop HAR files here</h3>
          <p className="text-xs text-text-dim max-w-xs leading-relaxed">
            Drag &amp; drop one or more <span className="font-mono text-text font-medium">.har</span> files to analyze and compare network performance.
          </p>
        </div>

        <div className="my-1 flex items-center gap-3 w-full max-w-xs">
          <div className="h-[1px] flex-1 bg-border" />
          <span className="text-[10px] uppercase font-semibold text-text-faint tracking-wider">or</span>
          <div className="h-[1px] flex-1 bg-border" />
        </div>

        <UploadButton
          label="Browse HAR Files"
          onSelect={loadFiles}
          className="btn-sm-accent h-8 px-4 text-xs font-semibold shadow-md hover:brightness-110 cursor-pointer"
        />
      </div>
    </div>
  )
}
