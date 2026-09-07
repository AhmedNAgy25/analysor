/* oxlint-disable eslint/no-control-regex */
export const bold = (s: string) => `\x1b[1m${s}\x1b[0m`
export const dim = (s: string) => `\x1b[2m${s}\x1b[0m`
export const red = (s: string) => `\x1b[31m${s}\x1b[0m`
export const green = (s: string) => `\x1b[32m${s}\x1b[0m`
export const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`
export const blue = (s: string) => `\x1b[34m${s}\x1b[0m`
export const magenta = (s: string) => `\x1b[35m${s}\x1b[0m`
export const cyan = (s: string) => `\x1b[36m${s}\x1b[0m`

export function statusBadge(status: number): string {
  const str = String(status)
  if (status >= 200 && status < 300) return green(str)
  if (status >= 300 && status < 400) return cyan(str)
  if (status >= 400 && status < 500) return yellow(str)
  if (status >= 500) return red(str)
  return dim(str || 'ERR')
}

export function roiScoreBadge(score: number): string {
  if (score >= 80) return red(bold(`🔴 ${score.toFixed(1)}/100`))
  if (score >= 50) return yellow(bold(`🟡 ${score.toFixed(1)}/100`))
  return green(`🟢 ${score.toFixed(1)}/100`)
}

export function timingBar(ms: number, maxMs: number, width = 30): string {
  if (maxMs <= 0 || ms <= 0) return dim('░'.repeat(width))
  const ratio = Math.min(1, ms / maxMs)
  const filled = Math.max(1, Math.round(ratio * width))
  const empty = Math.max(0, width - filled)
  return cyan('█'.repeat(filled)) + dim('░'.repeat(empty))
}

export function printTable(headers: string[], rows: string[][]): void {
  if (headers.length === 0) return

  // Calculate column widths
  const colWidths = headers.map((h, i) => {
    let max = h.length
    for (const r of rows) {
      // Strip ANSI escape codes to calculate actual display width
      const cell = r[i] || ''
      const plain = cell.replace(/\x1b\[[0-9;]*m/g, '')
      if (plain.length > max) max = plain.length
    }
    return max
  })

  // Format header row
  const headerLine = headers
    .map((h, i) => bold(h.padEnd(colWidths[i])))
    .join('  ')
  const separatorLine = colWidths
    .map((w) => dim('─'.repeat(w)))
    .join('  ')

  console.log(`  ${headerLine}`)
  console.log(`  ${separatorLine}`)

  // Format data rows
  for (const row of rows) {
    const line = row
      .map((cell, i) => {
        const plain = (cell || '').replace(/\x1b\[[0-9;]*m/g, '')
        const pad = Math.max(0, colWidths[i] - plain.length)
        return (cell || '') + ' '.repeat(pad)
      })
      .join('  ')
    console.log(`  ${line}`)
  }
}
