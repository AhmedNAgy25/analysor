const DEBUG_ENABLED = Boolean(
  process.env.DEBUG && /analysor/i.test(process.env.DEBUG),
)

export function debug(...args: unknown[]): void {
  if (DEBUG_ENABLED) {
    console.error('[analysor:mcp]', ...args)
  }
}

export function info(...args: unknown[]): void {
  console.error(...args)
}
