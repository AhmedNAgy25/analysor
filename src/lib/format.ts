export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '-'
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const v = bytes / 1024 ** i
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}

export function formatMs(ms: number, digits = 0): string {
  if (!Number.isFinite(ms) || ms < 0) return '-'
  if (ms < 1 && ms > 0) return `${ms.toFixed(2)} ms`
  if (ms < 1000) return `${ms.toFixed(digits)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function formatDeltaBytes(bytes: number): string {
  if (!Number.isFinite(bytes)) return '-'
  if (bytes === 0) return '0 B'
  const sign = bytes > 0 ? '+' : '-'
  return `${sign}${formatBytes(Math.abs(bytes))}`
}

export function formatDeltaMs(ms: number, digits = 0): string {
  if (!Number.isFinite(ms)) return '-'
  if (ms === 0) return '0 ms'
  const sign = ms > 0 ? '+' : '-'
  return `${sign}${formatMs(Math.abs(ms), digits)}`
}

export function formatClock(ts: number): string {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('en-GB', { hour12: false })
}

export function formatRelative(ms: number): string {
  if (!Number.isFinite(ms)) return '-'
  if (ms < 1000) return `${ms.toFixed(0)} ms`
  const s = ms / 1000
  if (s < 60) return `${s.toFixed(1)} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${Math.round(s % 60)}s`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

/** Escape a string for interpolation into HTML markup (text or attribute context). */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

/** Human-readable rendering of a byte cap for size-limit error messages. */
export function formatLimit(maxBytes: number): string {
  return maxBytes >= 1024 * 1024
    ? `${Number((maxBytes / 1024 / 1024).toFixed(1))} MB`
    : `${maxBytes} bytes`
}
