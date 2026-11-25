/**
 * Prepares a release: `npm run release -- <patch|minor|major>`.
 * Bumps package.json and the lockfile and dates the Unreleased notes. It does not
 * commit, tag or publish; publishing happens when the change reaches master.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { releaseUnreleased } from '../src/shared/lib/changelog.js'
import { CHANGELOG_PATH, currentVersion, readChangelog, ROOT, runScript } from './lib/project.js'
import { bumpVersion, isBump } from './lib/semver.js'

runScript(() => {
  const bump = process.argv[2] ?? ''
  if (!isBump(bump)) throw new Error('Usage: npm run release -- <patch|minor|major>')

  const version = bumpVersion(currentVersion(), bump)
  const date = new Date().toISOString().slice(0, 10)
  // Checked first, so nothing is written when there are no notes to release
  const changelog = releaseUnreleased(readChangelog(), version, date)

  execFileSync('npm', ['version', version, '--no-git-tag-version'], { cwd: ROOT, stdio: 'ignore' })
  fs.writeFileSync(CHANGELOG_PATH, changelog)

  console.log(`Prepared ${version}. Review the diff and commit it. It is published when it reaches master.`)
})
