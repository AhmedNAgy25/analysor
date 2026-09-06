import { parseArgs, getFlagNum, hasFlag } from '../args'
import { pruneArchives } from '../storage'
import { bold, green, cyan } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { flags } = parseArgs(args)
  const keep = getFlagNum(flags, 'keep') ?? 10

  const deleted = pruneArchives(keep)

  if (hasFlag(flags, 'json')) {
    console.log(JSON.stringify({ keep, prunedCount: deleted.length, deletedArchives: deleted }, null, 2))
    return
  }

  console.log(`\n  ${green('✓')} ${bold('Storage Prune Complete')}`)
  console.log(`  ──────────────────────────────────────────`)
  console.log(`  Retained most recent: ${bold(String(keep))} captures`)
  console.log(`  Pruned captures:      ${deleted.length}`)
  if (deleted.length > 0) {
    console.log(`  Deleted IDs:          ${cyan(deleted.join(', '))}`)
  }
  console.log(``)
}
