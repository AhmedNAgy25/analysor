/** Checks a pull request against the release flow. Run by .github/workflows/pr-rules.yml. */
import { execFileSync } from 'node:child_process'
import { checkPullRequest } from './lib/pr-rules.js'
import { currentVersion, readChangelog, requireEnv, ROOT, runScript, versionOf } from './lib/project.js'

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
}

function parseLabels(json: string): string[] {
  const parsed: unknown = JSON.parse(json)
  if (!Array.isArray(parsed)) throw new Error('PR_LABELS is not a JSON array')
  return parsed.filter((label): label is string => typeof label === 'string')
}

runScript(() => {
  const base = requireEnv('PR_BASE')
  const baseRef = `origin/${base}`
  const problems = checkPullRequest({
    base,
    head: requireEnv('PR_HEAD'),
    sameRepo: requireEnv('PR_HEAD_REPO') === requireEnv('GITHUB_REPOSITORY'),
    labels: parseLabels(requireEnv('PR_LABELS')),
    changedFiles: git('diff', '--name-only', `${baseRef}...HEAD`).split('\n').filter(Boolean),
    version: currentVersion(),
    changelog: readChangelog(),
    baseVersion: versionOf(git('show', `${baseRef}:package.json`)),
  })
  if (problems.length > 0) throw new Error(problems.join('\n'))
  console.log('This pull request follows the release flow.')
})
