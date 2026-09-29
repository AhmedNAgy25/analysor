import { memo } from 'react'
import { Zap, AlertTriangle, Filter, Check } from 'lucide-react'
import { cx } from '../../../shared/lib/cx'
import type { NoiseCategory } from '../../../shared/lib/noise-filter'

export interface NoiseNoticeBannerProps {
  filterDevNoise: boolean
  onToggle: () => void
  totalCount: number
  noiseCounts: Record<NoiseCategory, number>
}

export const NoiseNoticeBanner = memo(function NoiseNoticeBanner({
  filterDevNoise,
  onToggle,
  totalCount,
  noiseCounts,
}: NoiseNoticeBannerProps) {
  const noiseTotal =
    noiseCounts.dev_tooling + noiseCounts.browser_noise + noiseCounts.unrelated_loopback

  if (noiseTotal === 0) return null

  return (
    <div
      className={cx(
        'mx-2 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors',
        filterDevNoise
          ? 'border-accent/30 bg-accent/10 text-text'
          : 'border-warn/30 bg-warn/10 text-text',
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {filterDevNoise ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent">
            <Zap className="h-3 w-3" />
          </span>
        ) : (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-warn/20 text-warn">
            <AlertTriangle className="h-3 w-3" />
          </span>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-text">
            {filterDevNoise
              ? `${noiseTotal} Dev & Outlier Request${noiseTotal === 1 ? '' : 's'} Excluded`
              : `Showing All ${totalCount} Requests`}
          </span>

          <span className="text-text-dim text-[11px]">
            {filterDevNoise
              ? 'Benchmarks reflect pure application performance (HMR, WebSockets & maps filtered).'
              : `Includes ${noiseTotal} dev/outlier request${noiseTotal === 1 ? '' : 's'} that may skew benchmarks.`}
          </span>

          {filterDevNoise && (
            <div className="hidden sm:flex items-center gap-1 ml-1">
              {noiseCounts.dev_tooling > 0 && (
                <span className="rounded bg-surface-2 border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                  {noiseCounts.dev_tooling} HMR/dev
                </span>
              )}
              {noiseCounts.browser_noise > 0 && (
                <span className="rounded bg-surface-2 border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                  {noiseCounts.browser_noise} browser
                </span>
              )}
              {noiseCounts.unrelated_loopback > 0 && (
                <span className="rounded bg-surface-2 border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                  {noiseCounts.unrelated_loopback} local daemon
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onToggle}
        className={cx(
          'inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-all shadow-xs cursor-pointer shrink-0',
          filterDevNoise
            ? 'bg-surface border border-border hover:border-accent hover:text-accent text-text'
            : 'bg-warn text-bg hover:opacity-90 font-semibold',
        )}
      >
        {filterDevNoise ? (
          <>
            <Filter className="h-3 w-3" /> Show All ({totalCount})
          </>
        ) : (
          <>
            <Check className="h-3 w-3" /> Filter Dev Noise
          </>
        )}
      </button>
    </div>
  )
})
