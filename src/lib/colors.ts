const STATUS_COLOR: Record<string, string> = {
  '2': 'text-ok',
  '3': 'text-cyan',
  '4': 'text-warn',
  '5': 'text-err',
}

export function statusColor(status: number): string {
  if (status === 0) return 'text-err'
  const group = String(Math.floor(status / 100))
  return STATUS_COLOR[group] ?? 'text-text-dim'
}

export function typeColor(type: string): string {
  switch (type) {
    case 'document':
    case 'text/html':
      return 'text-purple'
    case 'stylesheet':
      return 'text-cyan'
    case 'image':
      return 'text-ok'
    case 'font':
      return 'text-warn'
    case 'script':
    case 'text/javascript':
    case 'application/json':
    case 'json':
      return 'text-accent'
    default:
      return 'text-text-dim'
  }
}
