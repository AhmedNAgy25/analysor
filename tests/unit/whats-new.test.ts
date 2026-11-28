import { describe, expect, it } from 'vitest'
import { parseInline, parseReleases, unseenReleases } from '../../src/features/whats-new/lib/releaseNotes'

const CHANGELOG = `# Changelog

## [Unreleased]

- Not out yet.

## [1.2.0] - 2026-12-10

### Added

- First thing,
  on two lines.
- Second thing.

### Removed

## [1.1.0] - 2026-12-01

- A note without a heading.

## [1.0.0] - 2026-11-25

- First release.
`

describe('parseReleases', () => {
  const releases = parseReleases(CHANGELOG)

  it('leaves out unreleased notes and empty groups', () => {
    expect(releases.map((r) => r.version)).toEqual(['1.2.0', '1.1.0', '1.0.0'])
    expect(releases[0].groups).toEqual([
      { title: 'Added', items: ['First thing, on two lines.', 'Second thing.'] },
    ])
  })

  it('keeps notes that have no heading', () => {
    expect(releases[1].groups).toEqual([{ title: '', items: ['A note without a heading.'] }])
  })
})

describe('unseenReleases', () => {
  const releases = parseReleases(CHANGELOG)
  const versions = (lastSeen: string) => unseenReleases(releases, lastSeen).map((r) => r.version)

  it('lists every release since the last one seen', () => {
    expect(versions('1.0.0')).toEqual(['1.2.0', '1.1.0'])
    expect(versions('1.1.0')).toEqual(['1.2.0'])
    expect(versions('1.2.0')).toEqual([])
  })

  it('shows only the newest to someone with nothing recorded, and nothing after a downgrade', () => {
    expect(versions('')).toEqual(['1.2.0'])
    expect(versions('2.0.0')).toEqual([])
    expect(unseenReleases([], '')).toEqual([])
  })
})

describe('parseInline', () => {
  it('splits code and strong text and keeps link labels', () => {
    expect(parseInline('Use `analysor scan` **now**, see [docs](https://example.com).')).toEqual([
      { kind: 'text', text: 'Use ' },
      { kind: 'code', text: 'analysor scan' },
      { kind: 'text', text: ' ' },
      { kind: 'strong', text: 'now' },
      { kind: 'text', text: ', see docs.' },
    ])
  })

  it('leaves unclosed marks and HTML as plain text', () => {
    expect(parseInline('a ` b ** <img>')).toEqual([{ kind: 'text', text: 'a ` b ** <img>' }])
  })
})
