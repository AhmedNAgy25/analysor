import { useStore } from '../../store'

export function LoadingOverlay() {
  const loading = useStore((s) => s.loading)

  if (!loading) return null

  return (
    <div className="fixed inset-0 z-[150] flex flex-col items-center justify-center bg-bg/80 backdrop-blur-sm p-4 animate-in fade-in duration-200 select-none">
      <div className="flex flex-col items-center gap-5 bg-surface border border-border rounded-xl shadow-2xl p-8 max-w-xs w-full text-center">
        <div className="relative flex h-12 w-12 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-4 border-surface-3" />
          <div className="absolute inset-0 rounded-full border-4 border-accent border-t-transparent animate-spin" />
        </div>
        <div className="flex flex-col gap-1.5 w-full">
          <h3 className="text-[15px] font-semibold text-text">
            {loading.stage === 'reading' ? 'Reading File' : loading.stage === 'parsing' ? 'Parsing HAR' : 'Loading'}
          </h3>
          <p className="text-[13px] text-text-dim w-full truncate font-mono px-2" title={loading.name}>
            {loading.name}
          </p>
        </div>
        
        {loading.progress !== undefined && (
          <div className="w-full h-1.5 bg-surface-3 rounded-full overflow-hidden mt-2">
            <div 
              className="h-full bg-accent transition-all duration-200" 
              style={{ width: `${loading.progress}%` }} 
            />
          </div>
        )}
      </div>
    </div>
  )
}
