import { execSync } from 'node:child_process'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

console.log('====================================================')
console.log('    Analysor CLI Comprehensive QA Test Suite        ')
console.log('====================================================\n')

function runCli(cmd: string): { stdout: string; exitCode: number } {
  try {
    const stdout = execSync(`npx tsx bin/analysor.ts ${cmd}`, {
      encoding: 'utf-8',
      cwd: process.cwd(),
      maxBuffer: 25 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return { stdout, exitCode: 0 }
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; status?: number }
    return {
      stdout: (e.stdout || '') + (e.stderr || ''),
      exitCode: e.status ?? 1,
    }
  }
}

async function runQa() {
  const scratchDir = path.resolve(process.cwd(), 'scratch')
  if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true })
  const corruptHarPath = path.join(scratchDir, 'corrupt.har')
  fs.writeFileSync(corruptHarPath, 'THIS IS NOT VALID JSON')
  // AKIAIOSFODNN7EXAMPLE is AWS's documented example key: scanner-tripping
  // but guaranteed fake. Committed sample HARs must stay credential-free.
  const secretHarPath = path.join(scratchDir, 'secret.har')
  fs.writeFileSync(
    secretHarPath,
    JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'qa', version: '1.0' },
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

  try {
    // 1. Help Command Variations
    console.log('[1/8] Testing: help command & flag variations...')
    for (const cmd of ['help', '--help', '-h', '']) {
      const res = runCli(cmd)
      assert.strictEqual(res.exitCode, 0, `Command '${cmd}' should exit 0`)
      assert(res.stdout.includes('Analysor CLI'), `Output for '${cmd}' should include header`)
      assert(res.stdout.includes('COMMANDS'), `Output for '${cmd}' should list commands`)
    }

    // Unknown command check
    const unknownRes = runCli('nonexistent-command')
    assert(unknownRes.exitCode !== 0, 'Unknown command must exit non-zero')
    assert(
      unknownRes.stdout.includes('Unknown command') || unknownRes.stdout.includes('Usage:'),
      'Should indicate unknown command',
    )
    console.log('  ✓ Help and unknown command handling verified')

    // 2. Import Command (Positive and Negative paths)
    console.log('\n[2/8] Testing: import command...')
    const importJsonRes = runCli(
      'import sample-hars/nezuko-system.vercel.app-base.har --tag cli-qa-tag --tag extra-tag --json',
    )
    assert.strictEqual(importJsonRes.exitCode, 0)
    const importedMeta = JSON.parse(importJsonRes.stdout)
    assert(importedMeta.id, 'Import should output metadata with id')
    assert.strictEqual(importedMeta.entryCount, 124)
    assert(importedMeta.tags.includes('cli-qa-tag'))
    const archiveId = importedMeta.id

    // Terminal (non-JSON) formatted import
    const importTermRes = runCli('import sample-hars/nezuko-system.vercel.app-baseEmp.har --tag term-tag')
    assert.strictEqual(importTermRes.exitCode, 0)
    assert(importTermRes.stdout.includes('Imported Archive'), 'Terminal output should confirm import')

    // Negative: Non-existent file
    const importMissingRes = runCli('import does/not/exist.har')
    assert(importMissingRes.exitCode !== 0, 'Missing file import must exit non-zero')
    assert(
      importMissingRes.stdout.includes('Error') ||
        importMissingRes.stdout.includes('not found') ||
        importMissingRes.stdout.includes('ENOENT'),
    )

    // Negative: Corrupt file
    const importCorruptRes = runCli(`import ${corruptHarPath}`)
    assert(importCorruptRes.exitCode !== 0, 'Corrupt file import must exit non-zero')
    console.log('  ✓ Import command verified (JSON, terminal, missing file, corrupt file)')

    // 3. List Command (JSON, terminal, tag filtering)
    console.log('\n[3/8] Testing: list command...')
    const listJsonRes = runCli('list --json')
    assert.strictEqual(listJsonRes.exitCode, 0)
    const list = JSON.parse(listJsonRes.stdout)
    assert(Array.isArray(list), 'List --json must return an array')
    assert(list.some((a: { id: string }) => a.id === archiveId), 'Imported archive must be listed')

    // Tag filter matching
    const listTagRes = runCli('list --tag cli-qa-tag --json')
    assert.strictEqual(listTagRes.exitCode, 0)
    const tagFiltered = JSON.parse(listTagRes.stdout)
    assert(tagFiltered.length >= 1, 'Tag filter should match tagged archive')

    // Tag filter non-matching
    const listNoMatchRes = runCli('list --tag definitely-no-such-tag --json')
    assert.strictEqual(listNoMatchRes.exitCode, 0)
    const noMatch = JSON.parse(listNoMatchRes.stdout)
    assert.strictEqual(noMatch.length, 0, 'Non-existent tag should return empty array')

    // Terminal formatted list table
    const listTermRes = runCli('list')
    assert.strictEqual(listTermRes.exitCode, 0)
    assert(listTermRes.stdout.includes('ID') || listTermRes.stdout.includes('URL'), 'Terminal table should contain headers')
    console.log('  ✓ List command verified (JSON, terminal table, tag filters)')

    // 4. Summary Command
    console.log('\n[4/8] Testing: summary command...')
    // By archive ID
    const sumIdRes = runCli(`summary ${archiveId} --json`)
    assert.strictEqual(sumIdRes.exitCode, 0)
    const sumId = JSON.parse(sumIdRes.stdout)
    assert.strictEqual(sumId.total, 124)

    // By direct filesystem path
    const sumPathRes = runCli('summary sample-hars/nezuko-system.vercel.app-base.har --json')
    assert.strictEqual(sumPathRes.exitCode, 0)
    const sumPath = JSON.parse(sumPathRes.stdout)
    assert.strictEqual(sumPath.total, 124)

    // Terminal formatted output
    const sumTermRes = runCli(`summary ${archiveId}`)
    assert.strictEqual(sumTermRes.exitCode, 0)
    assert(
      sumTermRes.stdout.includes('TOTAL REQUESTS') ||
        sumTermRes.stdout.includes('Total: 124') ||
        sumTermRes.stdout.includes('Summary'),
    )

    // Error on missing archive
    const sumMissingRes = runCli('summary definitely-missing-archive --json')
    assert(sumMissingRes.exitCode !== 0, 'Missing archive must fail')
    console.log('  ✓ Summary command verified (ID, path, terminal table, error handling)')

    // 5. ROI Command (ROI Mode)
    console.log('\n[5/8] Testing: roi command...')
    const roiJsonRes = runCli(`roi ${archiveId} --top 3 --json`)
    assert.strictEqual(roiJsonRes.exitCode, 0)
    const roi = JSON.parse(roiJsonRes.stdout)
    assert.strictEqual(roi.topRoiTargets.length, 3, 'Should respect --top 3')
    assert(roi.topRoiTargets[0].roiScore >= roi.topRoiTargets[1].roiScore, 'Must be sorted by score desc')
    assert(roi.quickWins.length > 0, 'Must produce quick wins')

    // Terminal formatted ROI view with color score badges
    const roiTermRes = runCli(`roi ${archiveId} --top 3`)
    assert.strictEqual(roiTermRes.exitCode, 0)
    assert(roiTermRes.stdout.includes('ROI') || roiTermRes.stdout.includes('QUICK WINS') || roiTermRes.stdout.includes('Optimization'))

    // Error on missing
    const roiMissingRes = runCli('roi nonexistent-archive --json')
    assert(roiMissingRes.exitCode !== 0)
    console.log('  ✓ ROI command verified (--top, JSON, terminal badges, quick wins, error handling)')

    // 6. Diff Command
    console.log('\n[6/8] Testing: diff command...')
    const diffJsonRes = runCli(
      'diff sample-hars/nezuko-system.vercel.app-base.har sample-hars/nezuko-system.vercel.app-baseEmp.har --json',
    )
    assert.strictEqual(diffJsonRes.exitCode, 0)
    const diff = JSON.parse(diffJsonRes.stdout)
    assert.strictEqual(diff.baseline.requests, 124)
    assert.strictEqual(diff.current.requests, 31)
    assert.strictEqual(diff.deltas.requestsDelta, -93)

    // Terminal formatted diff view with positive and negative deltas
    const diffTermRes = runCli(
      'diff sample-hars/nezuko-system.vercel.app-base.har sample-hars/nezuko-system.vercel.app-baseEmp.har',
    )
    assert.strictEqual(diffTermRes.exitCode, 0)
    assert(diffTermRes.stdout.includes('DIFF') || diffTermRes.stdout.includes('Baseline') || diffTermRes.stdout.includes('Requests:'))

    // Error on missing target
    const diffMissingRes = runCli('diff sample-hars/nezuko-system.vercel.app-base.har missing-target.har')
    assert(diffMissingRes.exitCode !== 0)
    console.log('  ✓ Diff command verified (JSON, negative deltas, terminal side-by-side, error handling)')

    // 7. Scan Command
    console.log('\n[7/8] Testing: scan command...')
    const scanJsonRes = runCli(`scan ${secretHarPath} --json`)
    assert.strictEqual(scanJsonRes.exitCode, 0)
    const scan = JSON.parse(scanJsonRes.stdout)
    assert(scan.totalFindings > 0)
    assert(scan.bodySecretsCount > 0)

    // Terminal formatted scan output
    const scanTermRes = runCli(`scan ${secretHarPath}`)
    assert.strictEqual(scanTermRes.exitCode, 0)
    assert(scanTermRes.stdout.includes('SECURITY') || scanTermRes.stdout.includes('Findings'))

    // Error on missing
    const scanMissingRes = runCli('scan missing-archive.har')
    assert(scanMissingRes.exitCode !== 0)
    console.log('  ✓ Scan command verified (JSON, terminal output, error handling)')

    // 8. View Command & Embedded Server Testing
    console.log('\n[8/8] Testing: view command & embedded HTTP server...')
    const viewHelpRes = runCli('view --help')
    assert.strictEqual(viewHelpRes.exitCode, 0)
    assert(viewHelpRes.stdout.includes('Usage: analysor view'))

    const { startServer } = await import('../src/adapters/cli/server')
    const testServer = await startServer({
      port: 0,
      distDir: path.resolve(process.cwd(), 'dist'),
      archivesDir: path.resolve(process.cwd(), '.analysor/archives'),
    })
    const assignedPort = (testServer.address() as { port: number }).port
    try {
      const healthRes = await fetch(`http://127.0.0.1:${assignedPort}/api/health`)
      assert.strictEqual(healthRes.status, 200)
      const health = (await healthRes.json()) as { status: string }
      assert.strictEqual(health.status, 'ok')

      const listRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archive-list`)
      assert.strictEqual(listRes.status, 200)
      const listData = (await listRes.json()) as { archives?: unknown[] } | unknown[]
      const archives = Array.isArray(listData) ? listData : listData.archives
      assert(Array.isArray(archives))

      const fileRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(archiveId)}`)
      assert.strictEqual(fileRes.status, 200)
      const fileHar = (await fileRes.json()) as { log: { entries: unknown[] } }
      assert.strictEqual(fileHar.log.entries.length, 124)

      // Test New Storage REST CRUD API
      // A. POST /api/archives
      const uploadSample = JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 'qa-test', version: '1.0' },
          entries: [
            {
              startedDateTime: '2026-09-06T00:00:00.000Z',
              time: 42,
              request: {
                method: 'GET',
                url: 'https://example.com/test-endpoint',
                headers: [{ name: 'Authorization', value: 'Bearer QA_SECRET_TOKEN' }],
              },
              response: { status: 200 },
            },
          ],
        },
      })
      const uploadRes = await fetch(
        `http://127.0.0.1:${assignedPort}/api/archives?fileName=${encodeURIComponent('rest-api-test.har')}&tag=${encodeURIComponent('qa-rest-tag')}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: uploadSample,
        },
      )
      assert.strictEqual(uploadRes.status, 201)
      const uploadData = (await uploadRes.json()) as { ok: boolean; id: string; meta: { tags: string[] } }
      assert(uploadData.ok && uploadData.id)
      const newArchiveId = uploadData.id

      // B. PATCH /api/archives/:id/tags
      const tagRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}/tags`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: ['qa-rest-tag', 'tagged-via-api'] }),
      })
      assert.strictEqual(tagRes.status, 200)
      const tagData = (await tagRes.json()) as { ok: boolean; meta: { tags: string[] } }
      assert(tagData.meta.tags.includes('tagged-via-api'))

      // C. GET /api/storage/stats
      const statsRes = await fetch(`http://127.0.0.1:${assignedPort}/api/storage/stats`)
      assert.strictEqual(statsRes.status, 200)
      const stats = (await statsRes.json()) as { totalBytes: number; archiveCount: number }
      assert(stats.totalBytes > 0)
      assert(stats.archiveCount > 0)

      // C2. PUT /api/archives/:id replaces the stored content (sanitize-in-place round trip)
      const redactedSample = uploadSample.replaceAll('QA_SECRET_TOKEN', '[REDACTED]')
      const putRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: redactedSample,
      })
      assert.strictEqual(putRes.status, 200)
      const putData = (await putRes.json()) as { ok: boolean; meta: { fileSizeBytes: number; tags: string[] } }
      assert(putData.ok)
      assert.strictEqual(putData.meta.fileSizeBytes, Buffer.byteLength(redactedSample))
      assert(putData.meta.tags.includes('tagged-via-api'))

      const replacedRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}`)
      assert.strictEqual(replacedRes.status, 200)
      const replacedHar = await replacedRes.text()
      assert(!replacedHar.includes('QA_SECRET_TOKEN'), 'stored archive still contains the secret after PUT')
      assert(replacedHar.includes('[REDACTED]'))

      // Unknown id and invalid content are rejected without touching the stored archive
      const putMissingRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/no-such-archive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: redactedSample,
      })
      assert.strictEqual(putMissingRes.status, 404)

      const putInvalidRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: '{"not":"a har"}',
      })
      assert.strictEqual(putInvalidRes.status, 400)
      const intactRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}`)
      assert.strictEqual(await intactRes.text(), replacedHar)

      // D. DELETE /api/archives/:id
      const delRes = await fetch(`http://127.0.0.1:${assignedPort}/api/archives/${encodeURIComponent(newArchiveId)}`, {
        method: 'DELETE',
      })
      assert.strictEqual(delRes.status, 200)

      console.log('  ✓ Embedded HTTP server & Storage CRUD API (/api/archives, /api/storage/stats) verified')
    } finally {
      testServer.closeAllConnections?.()
      await new Promise<void>((resolve) => testServer.close(() => resolve()))
    }

    console.log('\n====================================================')
    console.log('   🎉 ALL 8 CLI COMMANDS PASSED QA VERIFICATION!    ')
    console.log('====================================================\n')
  } finally {
    if (fs.existsSync(corruptHarPath)) fs.unlinkSync(corruptHarPath)
  }
}

runQa().catch((err) => {
  console.error('\n❌ CLI QA Test Suite FAILED:', err)
  process.exit(1)
})
