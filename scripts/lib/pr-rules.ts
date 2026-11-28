import { findSection, hasNotes } from '../../src/shared/lib/changelog.js'
import { compareVersions } from './semver.js'

export interface PullRequest {
  base: string
  head: string
  /** False for a pull request from a fork. */
  sameRepo: boolean
  labels: string[]
  changedFiles: string[]
  /** package.json version and changelog text on the head branch. */
  version: string
  changelog: string
  /** package.json version on the base branch. */
  baseVersion: string
}

export const SKIP_CHANGELOG = 'skip-changelog'
export const NO_RELEASE = 'no-release'

function checkDev(pr: PullRequest): string[] {
  // Bringing a released hotfix back: its notes are already on master
  if (pr.head === 'master' && pr.sameRepo) return []
  if (pr.labels.includes(SKIP_CHANGELOG) || pr.changedFiles.includes('CHANGELOG.md')) return []
  return [`Add a line under [Unreleased] in CHANGELOG.md, or use the "${SKIP_CHANGELOG}" label.`]
}

function checkMaster(pr: PullRequest): string[] {
  const problems: string[] = []
  if (!pr.sameRepo || !(pr.head === 'dev' || pr.head.startsWith('hotfix/'))) {
    problems.push('master only takes pull requests from dev or hotfix/*. Change the base branch to dev.')
  }
  if (pr.labels.includes(NO_RELEASE)) return problems
  if (compareVersions(pr.version, pr.baseVersion) <= 0) {
    problems.push(
      `Version ${pr.version} is not newer than ${pr.baseVersion}. Run "npm run release -- patch" (or minor, major) on the branch, or use the "${NO_RELEASE}" label.`,
    )
  } else if (!hasNotes(findSection(pr.changelog, pr.version))) {
    problems.push(`CHANGELOG.md has no notes for ${pr.version}.`)
  }
  return problems
}

/** Lists what stops a pull request from following the release flow; empty when it is fine. */
export function checkPullRequest(pr: PullRequest): string[] {
  if (pr.base === 'dev') return checkDev(pr)
  if (pr.base === 'master') return checkMaster(pr)
  return []
}
