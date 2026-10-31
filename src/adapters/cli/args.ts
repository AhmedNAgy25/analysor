export interface ParsedArgs {
  positional: string[]
  flags: Record<string, string | boolean | string[]>
}

/**
 * Flags that never take a value. Without this list `summary --json <id>` would
 * read `<id>` as the value of --json and lose the positional argument.
 */
const BOOLEAN_FLAGS = new Set(['json', 'include-noise', 'raw', 'open', 'no-open', 'help', 'version'])

export function parseArgs(args: string[]): ParsedArgs {
  const positional: string[] = []
  const flags: Record<string, string | boolean | string[]> = {}

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=')
      flags[arg.slice(2, eq)] = arg.slice(eq + 1)
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const next = args[i + 1]
      if (BOOLEAN_FLAGS.has(key)) {
        flags[key] = true
      } else if (next && !next.startsWith('--')) {
        if (key in flags) {
          const existing = flags[key]
          if (Array.isArray(existing)) {
            existing.push(next)
          } else if (typeof existing === 'string') {
            flags[key] = [existing, next]
          } else {
            flags[key] = next
          }
        } else {
          flags[key] = next
        }
        i++
      } else {
        flags[key] = true
      }
    } else if (arg.startsWith('-') && arg.length > 1) {
      // Short flag
      const key = arg.slice(1)
      flags[key] = true
    } else {
      positional.push(arg)
    }
  }

  return { positional, flags }
}

export function hasFlag(flags: Record<string, string | boolean | string[]>, key: string): boolean {
  return key in flags && flags[key] !== false
}

export function getFlagStr(flags: Record<string, string | boolean | string[]>, key: string): string | undefined {
  const v = flags[key]
  if (Array.isArray(v)) return v[0]
  return typeof v === 'string' ? v : undefined
}

export function getFlagStrList(flags: Record<string, string | boolean | string[]>, key: string): string[] {
  const v = flags[key]
  if (!v) return []
  if (Array.isArray(v)) {
    return v.flatMap((item) => item.split(',').map((s) => s.trim())).filter(Boolean)
  }
  if (typeof v === 'string') {
    return v.split(',').map((s) => s.trim()).filter(Boolean)
  }
  return []
}

export function getFlagNum(flags: Record<string, string | boolean | string[]>, key: string): number | undefined {
  const v = flags[key]
  if (typeof v === 'string') {
    const n = Number(v)
    return Number.isFinite(n) ? n : undefined
  }
  return undefined
}

