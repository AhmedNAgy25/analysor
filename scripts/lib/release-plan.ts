import { findSection, hasNotes } from '../../src/shared/lib/changelog.js'
import { compareVersions } from './semver.js'

export interface ReleaseState {
  version: string
  changelog: string
  publishedVersions: string[]
  latest: string
  /** Whether a GitHub Release for this version already exists. */
  hasRelease: boolean
}

export interface ReleasePlan {
  tag: string
  publish: boolean
  createRelease: boolean
  notes: string
}

/**
 * Decides what a push to master still has to do. Every step is skipped when it is
 * already done, so a run that failed halfway can be started again safely.
 */
export function planRelease(state: ReleaseState): ReleasePlan {
  const { version } = state
  const publish = !state.publishedVersions.includes(version)
  const plan: ReleasePlan = { tag: `v${version}`, publish, createRelease: !state.hasRelease, notes: '' }
  if (!publish && !plan.createRelease) return plan

  if (publish && compareVersions(version, state.latest) <= 0) {
    throw new Error(`${version} is not newer than ${state.latest}, the latest version on npm`)
  }
  const section = findSection(state.changelog, version)
  if (!hasNotes(section)) throw new Error(`CHANGELOG.md has no notes for ${version}`)
  return { ...plan, notes: section.body }
}
