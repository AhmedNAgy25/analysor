import { parseArgs, getFlagStr } from '../args'
import { tagArchive, untagArchive } from '../storage'
import { bold, green, cyan } from '../formatters'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const archiveId = positional[0]
  const tags = positional.slice(1)

  if (!archiveId) {
    console.error('Usage: analysor tag <archive-id> <tag1> [tag2...] [--remove <tag>]')
    process.exit(1)
  }

  const removeTag = getFlagStr(flags, 'remove') || getFlagStr(flags, 'untag')
  if (removeTag) {
    const updated = untagArchive(archiveId, removeTag)
    console.log(`\n  ${green('✓')} Removed tag ${bold(removeTag)} from ${cyan(archiveId)}`)
    console.log(`  Current tags: ${updated.tags.join(', ') || '(none)'}\n`)
    return
  }

  if (tags.length === 0) {
    console.error('Error: specify at least one tag to add, or --remove <tag>')
    process.exit(1)
  }

  const updated = tagArchive(archiveId, tags)
  console.log(`\n  ${green('✓')} Updated tags for ${cyan(archiveId)}: ${bold(updated.tags.join(', '))}\n`)
}
