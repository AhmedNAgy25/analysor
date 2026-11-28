export type Bump = 'patch' | 'minor' | 'major'

type Parts = [major: number, minor: number, patch: number]

const PLAIN_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** Only plain `X.Y.Z` releases are published automatically. */
export function parseVersion(version: string): Parts {
  const m = PLAIN_VERSION.exec(version)
  if (!m) throw new Error(`"${version}" is not a plain X.Y.Z version`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

/** Negative when a is older than b, positive when newer, 0 when equal. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parseVersion(a), parseVersion(b)]
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

export function isBump(value: string): value is Bump {
  return value === 'patch' || value === 'minor' || value === 'major'
}

export function bumpVersion(version: string, bump: Bump): string {
  const [major, minor, patch] = parseVersion(version)
  if (bump === 'major') return `${major + 1}.0.0`
  if (bump === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}
