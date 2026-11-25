/** Reads CHANGELOG.md (Keep a Changelog layout: one `## [version] - date` section per release). */

export interface ChangelogSection {
  /** `Unreleased`, or a version such as `1.1.0`. */
  version: string
  /** ISO date, empty for Unreleased. */
  date: string
  /** Markdown between this heading and the next one, trimmed. */
  body: string
}

export const UNRELEASED = 'Unreleased'

const HEADING = /^## \[([^\]]+)\](?: - (\d{4}-\d{2}-\d{2}))?[ \t]*$/gm

export function parseChangelog(text: string): ChangelogSection[] {
  const normalized = text.replace(/\r\n/g, '\n')
  const headings = [...normalized.matchAll(HEADING)]
  return headings.map((m, i) => ({
    version: m[1],
    date: m[2] ?? '',
    body: normalized.slice(m.index + m[0].length, headings[i + 1]?.index).trim(),
  }))
}

export function findSection(text: string, version: string): ChangelogSection | undefined {
  return parseChangelog(text).find((s) => s.version === version)
}

/** True when a section has at least one list item, so headings alone do not count as notes. */
export function hasNotes(section: ChangelogSection | undefined): section is ChangelogSection {
  return section !== undefined && /^[ \t]*[-*] \S/m.test(section.body)
}

/** Moves everything under Unreleased into a new dated version section. */
export function releaseUnreleased(text: string, version: string, date: string): string {
  if (!hasNotes(findSection(text, UNRELEASED))) {
    throw new Error('CHANGELOG.md has nothing under [Unreleased], so there is nothing to release')
  }
  if (findSection(text, version)) throw new Error(`CHANGELOG.md already has a section for ${version}`)
  return text.replace(/^## \[Unreleased\][ \t]*$/m, `## [${UNRELEASED}]\n\n## [${version}] - ${date}`)
}
