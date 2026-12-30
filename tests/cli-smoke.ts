import { execSync, spawnSync } from 'node:child_process'
import assert from 'node:assert'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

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
// 78 clean 2xx + 30 aborted 2xx (counted as failed) + 16 3xx = 124
assert.strictEqual(stats.okCount, 78, 'OK count should be 78')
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

// 7. Scan command (runtime-generated fixture — committed sample HARs must stay clean)
console.log('Testing: analysor scan...')
const scanDir = fs.mkdtempSync(path.join(os.tmpdir(), 'analysor-scan-'))
const scanFixture = path.join(scanDir, 'secret.har')
const runScan = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', 'bin/analysor.ts', 'scan', scanFixture, ...args], { encoding: 'utf8' })
try {
  // AKIAIOSFODNN7EXAMPLE is AWS's documented example key: scanner-tripping but guaranteed fake.
  fs.writeFileSync(
    scanFixture,
    JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'smoke', version: '1.0' },
        entries: [
          {
            startedDateTime: '2026-09-06T00:00:00.000Z',
            time: 50,
            request: {
              method: 'POST',
              url: 'https://api.example.com/v1/keys',
              postData: {
                mimeType: 'application/json',
                text: '{"apiKey":"AKIAIOSFODNN7EXAMPLE"}',
              },
            },
            response: { status: 200 },
          },
        ],
      },
    }),
  )
  const report = runScan('--json')
  assert.strictEqual(report.status, 0, report.stderr)
  const scan = JSON.parse(report.stdout)
  assert(scan.totalFindings > 0, 'Scan should detect findings in secret-bearing payload')
  assert(scan.bodySecretsCount > 0, 'Scan should detect sensitive payload data')

  const blocked = runScan('--fail-on', 'high', '--json')
  assert.strictEqual(blocked.status, 2, blocked.stderr)
  assert.strictEqual(blocked.stdout, report.stdout)
  assert.strictEqual(runScan('--fail-on', 'medium').status, 2, 'High findings also meet the medium threshold')

  const request = { method: 'GET', url: 'https://example.com/', cookies: [{ name: '_ga', value: 'example' }] }
  fs.writeFileSync(scanFixture, JSON.stringify({ log: { entries: [{ request, response: { status: 200 } }] } }))
  const below = runScan('--fail-on', 'medium', '--json')
  assert.strictEqual(below.status, 0, below.stderr)
  assert.strictEqual(JSON.parse(below.stdout).findings[0].severity, 'low')
  const low = runScan('--fail-on=low')
  assert.strictEqual(low.status, 2, low.stderr)
  assert.match(low.stdout, /Total Findings/)

  fs.writeFileSync(scanFixture, JSON.stringify({ log: { entries: [] } }))
  assert.strictEqual(runScan('--fail-on', 'low').status, 0, 'A clean scan should pass at every threshold')

  for (const args of [['--fail-on'], ['--fail-on', 'critical']]) {
    const invalid = runScan(...args)
    assert.strictEqual(invalid.status, 1)
    assert.match(invalid.stderr, /--fail-on/)
  }
} finally {
  fs.rmSync(scanDir, { recursive: true, force: true })
}
console.log('✓ Scan command passed')

console.log('\nAll Analysor CLI smoke tests passed successfully! ✓')
