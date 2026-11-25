import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..', '..')
export const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md')

/** Reads `version` out of package.json text. */
export function versionOf(packageJson: string): string {
  const parsed: unknown = JSON.parse(packageJson)
  if (typeof parsed === 'object' && parsed !== null && 'version' in parsed && typeof parsed.version === 'string') {
    return parsed.version
  }
  throw new Error('package.json has no version')
}

export function currentVersion(): string {
  return versionOf(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
}

export function readChangelog(): string {
  return fs.readFileSync(CHANGELOG_PATH, 'utf8')
}

export function requireEnv(name: string): string {
  const value = process.env[name]
  if (value === undefined || value === '') throw new Error(`${name} is not set`)
  return value
}

/** Prints one line instead of a stack trace and fails the process. */
export function runScript(main: () => void): void {
  try {
    main()
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`)
    process.exitCode = 1
  }
}
