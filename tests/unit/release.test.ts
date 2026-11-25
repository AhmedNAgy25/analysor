import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { findSection, hasNotes, parseChangelog, releaseUnreleased } from '../../src/shared/lib/changelog'
import { checkPullRequest, type PullRequest } from '../../scripts/lib/pr-rules'
import { planRelease, type ReleaseState } from '../../scripts/lib/release-plan'
import { bumpVersion, compareVersions, parseVersion } from '../../scripts/lib/semver'

const CHANGELOG = `# Changelog

## [Unreleased]

### Fixed

- A fix.

## [1.0.0] - 2026-11-25

- First release.
`

describe('changelog', () => {
  it('splits the file into sections', () => {
    expect(parseChangelog(CHANGELOG)).toEqual([
      { version: 'Unreleased', date: '', body: '### Fixed\n\n- A fix.' },
      { version: '1.0.0', date: '2026-11-25', body: '- First release.' },
    ])
    expect(parseChangelog(CHANGELOG.replace(/\n/g, '\r\n'))).toEqual(parseChangelog(CHANGELOG))
  })

  it('does not count empty headings as notes', () => {
    expect(hasNotes({ version: '1.1.0', date: '', body: '### Added\n\n### Fixed' })).toBe(false)
    expect(hasNotes(undefined)).toBe(false)
  })

  it('moves Unreleased under the new version and leaves an empty Unreleased', () => {
    const next = releaseUnreleased(CHANGELOG, '1.1.0', '2026-12-01')
    expect(parseChangelog(next).map((s) => s.version)).toEqual(['Unreleased', '1.1.0', '1.0.0'])
    expect(findSection(next, '1.1.0')).toEqual({ version: '1.1.0', date: '2026-12-01', body: '### Fixed\n\n- A fix.' })
    expect(findSection(next, 'Unreleased')?.body).toBe('')
  })

  it('refuses to release nothing, or the same version twice', () => {
    const released = releaseUnreleased(CHANGELOG, '1.1.0', '2026-12-01')
    expect(() => releaseUnreleased(released, '1.2.0', '2026-12-02')).toThrow('nothing under [Unreleased]')
    expect(() => releaseUnreleased(CHANGELOG, '1.0.0', '2026-12-02')).toThrow('already has a section')
  })

  it("parses the project's own changelog", () => {
    const sections = parseChangelog(fs.readFileSync('CHANGELOG.md', 'utf8'))
    expect(sections[0].version).toBe('Unreleased')
    for (const section of sections.slice(1)) {
      expect(hasNotes(section)).toBe(true)
      expect(section.date).not.toBe('')
      expect(() => parseVersion(section.version)).not.toThrow()
    }
  })
})

describe('versions', () => {
  it('bumps and compares by number', () => {
    expect(bumpVersion('1.9.9', 'patch')).toBe('1.9.10')
    expect(bumpVersion('1.9.9', 'minor')).toBe('1.10.0')
    expect(bumpVersion('1.9.9', 'major')).toBe('2.0.0')
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })

  it('rejects pre-release versions', () => {
    expect(() => parseVersion('1.1.0-beta.1')).toThrow('plain X.Y.Z')
  })
})

describe('pull request rules', () => {
  const pr = (over: Partial<PullRequest>): PullRequest => ({
    base: 'dev',
    head: 'fix/thing',
    sameRepo: true,
    labels: [],
    changedFiles: ['src/a.ts'],
    version: '1.0.0',
    changelog: CHANGELOG,
    baseVersion: '1.0.0',
    ...over,
  })
  const release = {
    base: 'master',
    head: 'dev',
    version: '1.1.0',
    changelog: releaseUnreleased(CHANGELOG, '1.1.0', '2026-12-01'),
  }

  it('asks for a changelog line on dev', () => {
    expect(checkPullRequest(pr({}))).toHaveLength(1)
    expect(checkPullRequest(pr({ changedFiles: ['CHANGELOG.md'] }))).toEqual([])
    expect(checkPullRequest(pr({ labels: ['skip-changelog'] }))).toEqual([])
    expect(checkPullRequest(pr({ head: 'master' }))).toEqual([])
    expect(checkPullRequest(pr({ head: 'master', sameRepo: false }))).toHaveLength(1)
  })

  it('lets only dev and hotfix branches of this repository into master', () => {
    expect(checkPullRequest(pr(release))).toEqual([])
    expect(checkPullRequest(pr({ ...release, head: 'hotfix/crash' }))).toEqual([])
    expect(checkPullRequest(pr({ ...release, head: 'feat/x' }))).toHaveLength(1)
    expect(checkPullRequest(pr({ ...release, sameRepo: false }))).toHaveLength(1)
  })

  it('asks for a new version with notes on master', () => {
    expect(checkPullRequest(pr({ ...release, version: '1.0.0' }))[0]).toContain('not newer')
    expect(checkPullRequest(pr({ ...release, changelog: CHANGELOG }))[0]).toContain('no notes')
    expect(checkPullRequest(pr({ ...release, version: '1.0.0', labels: ['no-release'] }))).toEqual([])
    expect(checkPullRequest(pr({ ...release, head: 'feat/x', labels: ['no-release'] }))).toHaveLength(1)
  })
})

describe('release plan', () => {
  const state = (over: Partial<ReleaseState>): ReleaseState => ({
    version: '1.1.0',
    changelog: releaseUnreleased(CHANGELOG, '1.1.0', '2026-12-01'),
    publishedVersions: ['0.0.0-stage', '1.0.0'],
    latest: '1.0.0',
    hasRelease: false,
    ...over,
  })

  it('publishes and releases a new version with its notes', () => {
    expect(planRelease(state({}))).toEqual({
      tag: 'v1.1.0',
      publish: true,
      createRelease: true,
      notes: '### Fixed\n\n- A fix.',
    })
  })

  it('does nothing for a version that is already out', () => {
    const plan = planRelease(state({ version: '1.0.0', hasRelease: true }))
    expect(plan).toMatchObject({ publish: false, createRelease: false })
  })

  it('only creates the missing release when npm already has the version', () => {
    const plan = planRelease(state({ publishedVersions: ['1.0.0', '1.1.0'], latest: '1.1.0' }))
    expect(plan).toMatchObject({ publish: false, createRelease: true })
  })

  it('stops on an older version or missing notes', () => {
    expect(() => planRelease(state({ latest: '1.2.0' }))).toThrow('not newer')
    expect(() => planRelease(state({ changelog: CHANGELOG }))).toThrow('no notes')
  })
})
