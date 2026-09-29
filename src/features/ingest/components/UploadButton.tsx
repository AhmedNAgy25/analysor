import { useRef } from 'react'
import { Icon } from '../../../shared/ui/icons'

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
        accept=".har,.har.gz,.gz,.zip,.json"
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
        className={`inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-[11px] font-medium text-text-dim hover:bg-surface-3 hover:text-text hover:border-border-2 transition-colors disabled:opacity-50 ${className}`}
      >
        <Icon name="upload" className="w-3 h-3 shrink-0" />
        <span className="leading-none">{label}</span>
      </button>
    </>
  )
}
