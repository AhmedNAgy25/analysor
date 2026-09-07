import { parseArgs, getFlagStr, hasFlag } from '../args'
import { listArchives } from '../storage'
import { formatBytes } from '../../../shared/lib/format'
import { bold, dim, cyan, printTable } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { flags } = parseArgs(args)
  const tag = getFlagStr(flags, 'tag')
  const archives = listArchives(tag ? { tag } : undefined)

  if (hasFlag(flags, 'json')) {
    console.log(JSON.stringify(archives, null, 2))
    return
  }

  console.log(`\n  ${bold('Analysor Archives')} ${dim(`(${archives.length} captures)`)}`)
  console.log(`  ─────────────────────────────────────────────────────────────`)

  if (archives.length === 0) {
    console.log(`  No archives found in .analysor/archives/.`)
    console.log(`  Run ${cyan('analysor import <file.har>')} to add one.\n`)
    return
  }

  const headers = ['ID', 'DATE', 'ENTRIES', 'SIZE', 'TAGS', 'URL / FILE']
  const rows = archives.map((a) => [
    cyan(a.id),
    a.capturedAt.slice(0, 10),
    String(a.entryCount),
    formatBytes(a.fileSizeBytes),
    a.tags.join(', ') || dim('-'),
    (a.url || a.fileName).slice(0, 45),
  ])

  printTable(headers, rows)
  console.log(``)
}
