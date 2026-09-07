import { parseArgs, getFlagStrList, hasFlag } from '../args'
import { importArchive } from '../storage'
import { formatBytes } from '../../../shared/lib/format'
import { bold, green, cyan } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const filePath = positional[0]

  if (!filePath) {
    console.error('Usage: analysor import <path-to-har> [--tag <tag>] [--json]')
    process.exit(1)
  }

  const tags = getFlagStrList(flags, 'tag')
  const meta = importArchive(filePath, tags)

  if (hasFlag(flags, 'json')) {
    console.log(JSON.stringify(meta, null, 2))
  } else {
    console.log(`\n  ${green('✓')} ${bold('Imported Archive')}`)
    console.log(`  ──────────────────────────────────────────`)
    console.log(`  ID:       ${cyan(meta.id)}`)
    console.log(`  File:     ${meta.fileName}`)
    console.log(`  Entries:  ${meta.entryCount}`)
    console.log(`  Size:     ${formatBytes(meta.fileSizeBytes)}`)
    if (meta.url) console.log(`  URL:      ${meta.url}`)
    if (meta.tags.length) console.log(`  Tags:     ${meta.tags.join(', ')}`)
    console.log(``)
  }
}
