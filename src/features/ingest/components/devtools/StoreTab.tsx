import { useStore } from '../../../../store'

export function StoreTab() {
  const storeState = useStore()

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-text">Live Zustand App State</span>
      <pre className="max-h-[350px] overflow-auto rounded border border-border bg-surface-3 p-3 font-mono text-[11px] text-accent select-text">
        {JSON.stringify(
          {
            fileCount: storeState.files.length,
            activeId: storeState.activeId,
            compareId: storeState.compareId,
            tab: storeState.tab,
            filter: storeState.filter,
            sort: storeState.sort,
            securityNotice: storeState.securityNotice,
            storageHydrated: storeState.storageHydrated,
            error: storeState.error,
          },
          null,
          2,
        )}
      </pre>
    </div>
  )
}
