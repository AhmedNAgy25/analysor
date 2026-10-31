import { parseArgs, getFlagStr } from '../args'
import { tagArchive, untagArchive } from '../storage'
import { bold, green, cyan } from '../formatters'

export type TagMode = 'add' | 'remove'

function removeTags(archiveId: string, tags: string[]): void {
  let current: string[] = []
  for (const tag of tags) current = untagArchive(archiveId, tag).tags
  console.log(`\n  ${green('✓')} Removed ${bold(tags.join(', '))} from ${cyan(archiveId)}`)
  console.log(`  Current tags: ${current.join(', ') || '(none)'}\n`)
}

/**
 * `analysor tag <id> <tags...> [--remove <tag>]` adds tags (or removes one with --remove).
 * `analysor untag <id> <tags...>` removes every listed tag.
 */
export async function run(args: string[], mode: TagMode = 'add'): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const archiveId = positional[0]
  const tags = positional.slice(1)

  if (!archiveId) {
    console.error('Usage: analysor tag <archive-id> <tag1> [tag2...] [--remove <tag>]')
    console.error('       analysor untag <archive-id> <tag1> [tag2...]')
    process.exit(1)
  }

  const flagTag = getFlagStr(flags, 'remove') || getFlagStr(flags, 'untag')
  const toRemove = mode === 'remove' ? [...tags, ...(flagTag ? [flagTag] : [])] : flagTag ? [flagTag] : []
  if (toRemove.length > 0) {
    removeTags(archiveId, toRemove)
    return
  }
  if (mode === 'remove' || tags.length === 0) {
    console.error(`Error: specify at least one tag to ${mode === 'remove' ? 'remove' : 'add, or --remove <tag>'}`)
    process.exit(1)
  }

  const updated = tagArchive(archiveId, tags)
  console.log(`\n  ${green('✓')} Updated tags for ${cyan(archiveId)}: ${bold(updated.tags.join(', '))}\n`)
}
