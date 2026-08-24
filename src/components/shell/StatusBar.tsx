import { useStore } from '../../store'
import { formatBytes } from '../../lib/format'

export function StatusBar() {
  const files = useStore((s) => s.files)
  const activeId = useStore((s) => s.activeId)
  const active = files.find((f) => f.id === activeId)

  if (!active) return null
  const { stats, har } = active
  return (
    <footer className="flex items-center gap-3 border-t border-border bg-surface px-2 py-1 text-[10.5px] text-text-dim shrink-0 font-mono">
      <span>
        {stats.total} requests
      </span>
      <span>{formatBytes(stats.totalBytes)} transferred</span>
      <span>
        {stats.okCount} ok · {stats.errCount} failed
      </span>
      <span>{har.creator.name} {har.creator.version} · HAR {har.version}</span>
      <span className="ml-auto">
        {har.fileName} · parsed in {active.parseMs}ms
      </span>
    </footer>
  )
}
