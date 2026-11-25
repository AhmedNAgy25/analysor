/**
 * Works out what a push to master has to publish. Run by .github/workflows/release.yml.
 * Writes `version`, `tag`, `publish` and `release` to GITHUB_OUTPUT and the notes to NOTES_FILE.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { currentVersion, readChangelog, requireEnv, ROOT, runScript } from './lib/project.js'
import { planRelease } from './lib/release-plan.js'

const PACKAGE = 'analysor'

function fromNpm(field: 'versions' | 'dist-tags.latest'): unknown {
  return JSON.parse(execFileSync('npm', ['view', PACKAGE, field, '--json'], { cwd: ROOT, encoding: 'utf8' }))
}

function publishedVersions(): string[] {
  const versions = fromNpm('versions')
  // npm prints a bare string when there is a single version
  return (Array.isArray(versions) ? versions : [versions]).filter((v): v is string => typeof v === 'string')
}

function latestVersion(): string {
  const latest = fromNpm('dist-tags.latest')
  if (typeof latest !== 'string') throw new Error('Could not read the latest version from npm')
  return latest
}

/** Only "not found" means there is no release; any other failure must stop the run. */
function hasRelease(tag: string): boolean {
  const res = spawnSync('gh', ['api', `repos/${requireEnv('GITHUB_REPOSITORY')}/releases/tags/${tag}`], { encoding: 'utf8' })
  if (res.status === 0) return true
  if (res.stderr?.includes('HTTP 404')) return false
  throw new Error(`Could not check the GitHub release ${tag}: ${res.stderr || res.error?.message}`)
}

runScript(() => {
  const version = currentVersion()
  const plan = planRelease({
    version,
    changelog: readChangelog(),
    publishedVersions: publishedVersions(),
    latest: latestVersion(),
    hasRelease: hasRelease(`v${version}`),
  })
  const outputs = [`version=${version}`, `tag=${plan.tag}`, `publish=${plan.publish}`, `release=${plan.createRelease}`]
  fs.writeFileSync(requireEnv('NOTES_FILE'), `${plan.notes}\n`)
  fs.appendFileSync(requireEnv('GITHUB_OUTPUT'), `${outputs.join('\n')}\n`)
  console.log(outputs.join('\n'))
})
