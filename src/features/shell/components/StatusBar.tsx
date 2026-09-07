import { useStore } from '../../../store'
import { formatBytes } from '../../../shared/lib/format'

export function StatusBar() {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const active = files.find((f) => f.id === activeId)

  if (!active) return null
  const { stats, har } = active
  return (
    <footer className="flex items-center gap-3 border-t border-border bg-surface px-2 py-1 text-[10.5px] text-text-dim shrink-0 font-mono overflow-x-auto scrollbar-hide whitespace-nowrap">
      <span>
        {stats.total} reqs
      </span>
      <span>{formatBytes(stats.totalBytes)}</span>
      <span className="hidden sm:inline">
        {stats.okCount} ok · {stats.errCount} err
      </span>
      <span className="hidden md:inline">{har.creator.name} {har.creator.version}</span>
      <span className="ml-auto">
        <span className="hidden sm:inline">{har.fileName} · </span>
        {active.parseMs}ms
      </span>
    </footer>
  )
}
