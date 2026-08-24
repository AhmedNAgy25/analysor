import { useRef } from 'react'
import { Icon } from './ui'

export function UploadButton({
  label = 'Upload HAR',
  disabled = false,
  className = '',
  onSelect,
}: {
  label?: string
  disabled?: boolean
  className?: string
  onSelect: (files: FileList | File[]) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".har,application/json"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onSelect(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        className={`flex items-center gap-1 rounded border border-border bg-surface-2 px-2 py-1 text-[11px] font-medium hover:bg-surface-3 transition-colors disabled:opacity-50 ${className}`}
      >
        <Icon name="upload" className="w-3 h-3" />
        {label}
      </button>
    </>
  )
}
