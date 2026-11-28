import { parseChangelog, UNRELEASED } from '../../../shared/lib/changelog.js'

export interface NoteGroup {
  /** `Added`, `Changed`, `Fixed`…, or empty for notes without a heading. */
  title: string
  items: string[]
}

export interface Release {
  version: string
  date: string
  groups: NoteGroup[]
}

export type InlineSpan = { kind: 'text' | 'code' | 'strong'; text: string }

const GROUP_HEADING = /^### (.+)$/
const LIST_ITEM = /^[-*] (.+)$/
const INDENTED = /^\s+(\S.*)$/

function parseGroups(body: string): NoteGroup[] {
  const groups: NoteGroup[] = [{ title: '', items: [] }]
  for (const line of body.split('\n')) {
    const group = groups[groups.length - 1]
    const heading = GROUP_HEADING.exec(line)
    const item = LIST_ITEM.exec(line)
    const continued = INDENTED.exec(line)
    if (heading) groups.push({ title: heading[1].trim(), items: [] })
    else if (item) group.items.push(item[1].trim())
    else if (continued && group.items.length > 0) group.items[group.items.length - 1] += ` ${continued[1]}`
  }
  return groups.filter((g) => g.items.length > 0)
}

/** Released versions in changelog order, newest first. Unreleased notes are left out. */
export function parseReleases(changelog: string): Release[] {
  return parseChangelog(changelog)
    .filter((s) => s.version !== UNRELEASED)
    .map(({ version, date, body }) => ({ version, date, groups: parseGroups(body) }))
}

/**
 * Releases someone has not read yet. Nothing is recorded for a person who used a
 * version older than this dialog, so they get the newest release only. A version the
 * changelog does not know means they went back to an older build: nothing is new.
 */
export function unseenReleases(releases: Release[], lastSeen: string): Release[] {
  if (lastSeen === '') return releases.slice(0, 1)
  const index = releases.findIndex((r) => r.version === lastSeen)
  return releases.slice(0, Math.max(index, 0))
}

/** Splits a note into plain, `code` and **strong** parts; links keep only their label. */
export function parseInline(note: string): InlineSpan[] {
  const text = note.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
    .filter((part) => part !== '')
    .map((part) => {
      if (/^`[^`]+`$/.test(part)) return { kind: 'code', text: part.slice(1, -1) }
      if (/^\*\*[^*]+\*\*$/.test(part)) return { kind: 'strong', text: part.slice(2, -2) }
      return { kind: 'text', text: part }
    })
}
