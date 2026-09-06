import { parseArgs } from '../args'
import { deleteArchive } from '../storage'
import { bold, green, red } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional } = parseArgs(args)
  const archiveId = positional[0]

  if (!archiveId) {
    console.error('Usage: analysor delete <archive-id>')
    process.exit(1)
  }

  try {
    deleteArchive(archiveId)
    console.log(`\n  ${green('✓')} Deleted archive: ${bold(archiveId)}\n`)
  } catch (err) {
    console.error(
      `\n  ${red('✗')} Failed to delete archive: ${err instanceof Error ? err.message : String(err)}\n`,
    )
    process.exit(1)
  }
}
