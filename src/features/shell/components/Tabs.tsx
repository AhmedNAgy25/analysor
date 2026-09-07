import { setTab, useStore, type Tab } from '../../../store'
import { cx } from '../../../shared/lib/cx'
import { Icon } from '../../../shared/ui/icons'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'summary', label: 'Summary', icon: 'chart' },
  { id: 'requests', label: 'Requests', icon: 'list' },
  { id: 'waterfall', label: 'Waterfall', icon: 'waterfall' },
  { id: 'diff', label: 'Diff', icon: 'diff' },
]

export function Tabs() {
  const tab = useStore((s) => s.tab)
  const files = useStore((s) => s.files)
  const filesCount = files.length
  const activeFile = useStore((s) => s.files.find((f) => f.id === s.activeId))

  return (
    <nav role="tablist" aria-label="Analysis views" className="flex items-center gap-1 border-b border-border bg-surface px-3 pt-1 shrink-0 select-none overflow-x-auto scrollbar-hide">
      {TABS.map((t) => {
        const isActive = tab === t.id
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${t.id}`}
            id={`tab-${t.id}`}
            disabled={t.id !== 'summary' && files.length === 0}
            type="button"
            onClick={() => setTab(t.id)}
            className={cx(
              'flex items-center gap-1.5 rounded-t border-b-2 px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
              isActive
                ? 'border-accent bg-surface-2 text-accent font-semibold shadow-sm'
                : 'border-transparent text-text-dim hover:text-text hover:bg-surface-2/40',
            )}
          >
            <Icon name={t.icon} className={cx('w-3.5 h-3.5', isActive ? 'text-accent' : 'text-text-faint')} />
            <span>{t.label}</span>

            {t.id === 'requests' && activeFile && (
              <span className="ml-1 rounded bg-surface-3 px-1.5 py-0.2 text-[9.5px] font-mono text-text-dim">
                {activeFile.stats.total.toLocaleString()}
              </span>
            )}

            {t.id === 'diff' && filesCount >= 2 && (
              <span className="ml-1 rounded bg-warn/15 border border-warn/30 px-1 py-0.2 text-[9.5px] font-bold text-warn">
                VS
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
