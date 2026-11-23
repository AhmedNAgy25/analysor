import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_NAME = 'analysor'

interface PackageJson {
  name?: unknown
  version?: unknown
}

function readPackageJson(dir: string): PackageJson | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as PackageJson
  } catch {
    return null
  }
}

/**
 * The folder holding Analysor's package.json. Found by walking up from this
 * module, so it works both from source (src/adapters/lib) and from the bundled
 * CLI in an installed package (dist-node/).
 */
function findPackageRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url))
  for (;;) {
    if (readPackageJson(dir)?.name === PACKAGE_NAME) return dir
    const parent = path.dirname(dir)
    if (parent === dir) throw new Error('Could not locate the Analysor package folder')
    dir = parent
  }
}

export const PACKAGE_ROOT = findPackageRoot()

/** Version from package.json, so `--version` and the MCP handshake never drift. */
export const PACKAGE_VERSION: string = (() => {
  const version = readPackageJson(PACKAGE_ROOT)?.version
  return typeof version === 'string' ? version : '0.0.0'
})()

/** True when running the compiled bundle (installed from npm) rather than TypeScript source. */
export const IS_BUNDLED = !fileURLToPath(import.meta.url).endsWith('.ts')

/** Command and arguments that start the Analysor CLI as a child process. */
export function cliCommand(): { command: string; args: string[] } {
  if (IS_BUNDLED) return { command: process.execPath, args: [path.join(PACKAGE_ROOT, 'dist-node', 'analysor.js')] }
  return { command: 'npx', args: ['tsx', path.join(PACKAGE_ROOT, 'bin', 'analysor.ts')] }
}
