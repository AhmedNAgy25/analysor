import { execSync } from 'node:child_process'
import assert from 'node:assert'

console.log('--- Analysor CLI Smoke Test ---')

function runCli(cmd: string): string {
  return execSync(`npx tsx bin/analysor.ts ${cmd}`, {
    encoding: 'utf-8',
    cwd: process.cwd(),
    maxBuffer: 20 * 1024 * 1024,
  })
}

// 1. Help command
console.log('Testing: analysor help...')
const helpOut = runCli('help')
assert(helpOut.includes('Analysor CLI'), 'Help output should include header')
assert(helpOut.includes('COMMANDS'), 'Help output should include commands')
console.log('✓ Help command passed')

// 2. Import command
console.log('Testing: analysor import...')
const importOut = runCli('import sample-hars/nezuko-system.vercel.app-base.har --tag smoke-test --json')
const importMeta = JSON.parse(importOut)
assert(importMeta.id, 'Import should return metadata with an ID')
assert.strictEqual(importMeta.entryCount, 124, 'Entry count should be 124')
assert(importMeta.tags.includes('smoke-test'), 'Tags should include smoke-test')
console.log('✓ Import command passed')

// 3. List command
console.log('Testing: analysor list...')
const listOut = runCli('list --json')
const archives = JSON.parse(listOut)
assert(Array.isArray(archives), 'List output should be an array')
assert(archives.some((a: { id: string }) => a.id === importMeta.id), 'Imported archive should appear in list')
console.log('✓ List command passed')

// 4. Summary command
console.log('Testing: analysor summary...')
const summaryOut = runCli(`summary ${importMeta.id} --json`)
const stats = JSON.parse(summaryOut)
assert.strictEqual(stats.total, 124, 'Stats total should be 124')
assert.strictEqual(stats.okCount, 108, 'OK count should be 108')
console.log('✓ Summary command passed')

// 5. ROI command (ROI Mode)
console.log('Testing: analysor roi...')
const roiOut = runCli(`roi ${importMeta.id} --json`)
const roi = JSON.parse(roiOut)
assert(roi.totalPageDurationMs > 0, 'Total page duration should be positive')
assert(roi.topRoiTargets.length > 0, 'Should have top ROI targets')
assert(roi.topRoiTargets[0].roiScore > 50, 'Top target should have substantial ROI score')
assert(roi.quickWins.length > 0, 'Should generate natural language quick wins')
console.log('✓ ROI command passed')

// 6. Diff command
console.log('Testing: analysor diff...')
const diffOut = runCli(
  'diff sample-hars/nezuko-system.vercel.app-base.har sample-hars/nezuko-system.vercel.app-baseEmp.har --json',
)
const diff = JSON.parse(diffOut)
assert.strictEqual(diff.baseline.requests, 124, 'Baseline requests should be 124')
assert.strictEqual(diff.current.requests, 31, 'Current requests should be 31')
assert.strictEqual(diff.deltas.requestsDelta, -93, 'Requests delta should be -93')
console.log('✓ Diff command passed')

// 7. Scan command
console.log('Testing: analysor scan...')
const scanOut = runCli('scan sample-hars/nezuko-system.vercel.app-baseEmp.har --json')
const scan = JSON.parse(scanOut)
assert(scan.totalFindings > 0, 'Scan should detect findings in login request')
assert(scan.bodySecretsCount > 0, 'Scan should detect sensitive payload data')
console.log('✓ Scan command passed')

console.log('\nAll Analysor CLI smoke tests passed successfully! ✓')
