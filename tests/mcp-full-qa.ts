import { spawn } from 'node:child_process'
import readline from 'node:readline'
import assert from 'node:assert'

console.log('====================================================')
console.log('   Analysor MCP Server Comprehensive QA Test Suite   ')
console.log('====================================================\n')

async function runFullMcpQa() {
  const child = spawn('npx', ['tsx', 'bin/mcp.ts'], {
    cwd: process.cwd(),
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, ANALYSOR_TEST_MODE: '1', NODE_ENV: 'test' },
  })

  const rl = readline.createInterface({
    input: child.stdout,
    crlfDelay: Infinity,
  })

  let msgId = 1
  const pendingRequests = new Map<number, (res: Record<string, unknown>) => void>()

  rl.on('line', (line) => {
    if (!line.trim().startsWith('{')) return
    try {
      const parsed = JSON.parse(line)
      if (parsed.id && pendingRequests.has(parsed.id)) {
        const resolve = pendingRequests.get(parsed.id)!
        pendingRequests.delete(parsed.id)
        resolve(parsed)
      }
    } catch {
      // Non-JSON output
    }
  })

  function sendRpc(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = msgId++
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, resolve)
      child.stdin.write(payload, (err) => {
        if (err) reject(err)
      })
      setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id)
          reject(new Error(`Timeout waiting for response to ${method} (id=${id})`))
        }
      }, 7000)
    })
  }

  function sendNotification(method: string, params: Record<string, unknown> = {}): void {
    const payload = JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n'
    child.stdin.write(payload)
  }

  try {
    // 1. Initialize Handshake
    console.log('[1/12] Testing: initialize handshake...')
    const initRes = await sendRpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'qa-tester', version: '2.0.0' },
    })
    const initResult = initRes.result as { protocolVersion: string; serverInfo: { name: string; version: string } }
    assert.strictEqual(initResult.protocolVersion, '2024-11-05')
    assert.strictEqual(initResult.serverInfo.name, 'analysor-mcp')
    sendNotification('notifications/initialized')
    console.log('  ✓ MCP handshake successful')

    // 2. tools/list Verification
    console.log('\n[2/12] Testing: tools/list registry audit...')
    const toolsRes = await sendRpc('tools/list', {})
    const toolsResult = toolsRes.result as { tools: { name: string; description: string; inputSchema: unknown }[] }
    assert.strictEqual(toolsResult.tools.length, 11, 'Exactly 11 tools must be registered')
    const toolMap = new Map(toolsResult.tools.map((t) => [t.name, t]))
    const requiredTools = [
      'list_archives',
      'get_archive_summary',
      'get_roi_analysis',
      'query_requests',
      'inspect_request',
      'analyze_waterfall',
      'compare_archives',
      'security_scan',
      'import_archive',
      'manage_storage',
      'open_in_ui',
    ]
    for (const toolName of requiredTools) {
      assert(toolMap.has(toolName), `Tool ${toolName} is missing from registry`)
      const t = toolMap.get(toolName)!
      assert(t.description && t.description.length > 10, `Tool ${toolName} has inadequate description`)
    }
    console.log('  ✓ All 11 tools correctly registered with schemas and descriptions')

    // 3. list_archives
    console.log('\n[3/12] Testing: list_archives tool...')
    const listCall = await sendRpc('tools/call', { name: 'list_archives', arguments: {} })
    const listData = listCall.result as { content: { text: string }[] }
    const archives = JSON.parse(listData.content[0].text)
    assert(Array.isArray(archives), 'list_archives should return an array')
    console.log(`  ✓ list_archives returned ${archives.length} archives`)

    // 4. get_archive_summary (Success & Error paths)
    console.log('\n[4/12] Testing: get_archive_summary tool...')
    const summaryCall = await sendRpc('tools/call', {
      name: 'get_archive_summary',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har' },
    })
    const summaryData = summaryCall.result as { content: { text: string }[] }
    const summary = JSON.parse(summaryData.content[0].text)
    assert.strictEqual(summary.totalRequests, 124)
    assert.strictEqual(summary.okCount, 78)
    assert(summary.timing.total)
    assert(summary.timing.p95)
    console.log('  ✓ get_archive_summary returned valid metrics for base HAR')

    // Error path: non-existent archive
    const errSummaryCall = await sendRpc('tools/call', {
      name: 'get_archive_summary',
      arguments: { archive: 'sample-hars/non-existent-file.har' },
    })
    const errSummaryResult = errSummaryCall.result as { isError?: boolean; content: { text: string }[] }
    assert(errSummaryResult.isError === true, 'Non-existent archive must return isError: true')
    assert(errSummaryResult.content[0].text.includes('Failed to get summary'), 'Error message must be provided')
    console.log('  ✓ get_archive_summary gracefully caught non-existent archive')

    // 5. get_roi_analysis
    console.log('\n[5/12] Testing: get_roi_analysis (ROI Mode)...')
    const roiCall = await sendRpc('tools/call', {
      name: 'get_roi_analysis',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har', topN: 3 },
    })
    const roiData = roiCall.result as { content: { text: string }[] }
    const roi = JSON.parse(roiData.content[0].text)
    assert.strictEqual(roi.topRoiTargets.length, 3, 'Should respect topN: 3 parameter')
    assert(roi.topRoiTargets[0].roiScore >= roi.topRoiTargets[1].roiScore, 'Targets must be sorted by ROI score desc')
    assert(Array.isArray(roi.quickWins), 'quickWins must be an array')
    assert(roi.quickWins.length > 0, 'Should have generated quick wins')
    console.log(`  ✓ get_roi_analysis identified top ${roi.topRoiTargets.length} bottlenecks with score max=${roi.topRoiTargets[0].roiScore}`)

    // 6. query_requests
    console.log('\n[6/12] Testing: query_requests filtering...')
    const queryCall = await sendRpc('tools/call', {
      name: 'query_requests',
      arguments: {
        archive: 'sample-hars/nezuko-system.vercel.app-base.har',
        status: 200,
        method: 'GET',
        domain: 'nezuko-system.vercel.app',
        limit: 10,
      },
    })
    const queryData = queryCall.result as { content: { text: string }[] }
    const queryRes = JSON.parse(queryData.content[0].text)
    assert(Array.isArray(queryRes.results), 'query_requests must return results array')
    assert(typeof queryRes.excludedNoise === 'number', 'query_requests must report excluded noise')
    assert(queryRes.results.length > 0 && queryRes.results.length <= 10, 'Must respect limit')
    for (const r of queryRes.results) {
      assert.strictEqual(r.status, 200)
      assert.strictEqual(r.method, 'GET')
      assert(r.url.includes('nezuko-system.vercel.app'))
    }
    const sampleEntryIndex = queryRes.results[0].index
    console.log(`  ✓ query_requests filtered correctly (${queryRes.results.length} matches, sample index: ${sampleEntryIndex})`)

    // 7. inspect_request
    console.log('\n[7/12] Testing: inspect_request...')
    const inspectCall = await sendRpc('tools/call', {
      name: 'inspect_request',
      arguments: {
        archive: 'sample-hars/nezuko-system.vercel.app-base.har',
        entryIndex: sampleEntryIndex,
      },
    })
    const inspectData = inspectCall.result as { content: { text: string }[] }
    const inspected = JSON.parse(inspectData.content[0].text)
    assert.strictEqual(inspected.index, sampleEntryIndex)
    assert(inspected.url)
    assert(inspected.timings)
    assert(Array.isArray(inspected.requestHeaders))
    assert(Array.isArray(inspected.responseHeaders))
    console.log(`  ✓ inspect_request returned deep metadata for index ${sampleEntryIndex}`)

    // 8. analyze_waterfall
    console.log('\n[8/12] Testing: analyze_waterfall...')
    const waterfallCall = await sendRpc('tools/call', {
      name: 'analyze_waterfall',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har' },
    })
    const waterfallData = waterfallCall.result as { content: { text: string }[] }
    const waterfall = JSON.parse(waterfallData.content[0].text)
    assert(typeof waterfall.performanceScore === 'number')
    assert(Array.isArray(waterfall.issues))
    console.log(`  ✓ analyze_waterfall computed performance score: ${waterfall.performanceScore}/100 with ${waterfall.issues.length} issues`)

    // 9. compare_archives
    console.log('\n[9/12] Testing: compare_archives diffing...')
    const diffCall = await sendRpc('tools/call', {
      name: 'compare_archives',
      arguments: {
        baseArchive: 'sample-hars/nezuko-system.vercel.app-base.har',
        targetArchive: 'sample-hars/nezuko-system.vercel.app-baseEmp.har',
      },
    })
    const diffData = diffCall.result as { content: { text: string }[] }
    const diff = JSON.parse(diffData.content[0].text)
    assert.strictEqual(diff.baseline.requests, 124)
    assert.strictEqual(diff.target.requests, 31)
    assert.strictEqual(diff.deltas.requestsDelta, -93)
    assert(diff.deltas.avgTimeDelta)
    assert(diff.deltas.bytesDelta)
    console.log(`  ✓ compare_archives diff verified: requestsDelta=${diff.deltas.requestsDelta}, avgTimeDelta=${diff.deltas.avgTimeDelta}, bytesDelta=${diff.deltas.bytesDelta}`)

    // 10. security_scan
    console.log('\n[10/12] Testing: security_scan...')
    const scanCall = await sendRpc('tools/call', {
      name: 'security_scan',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har' },
    })
    const scanData = scanCall.result as { content: { text: string }[] }
    const scan = JSON.parse(scanData.content[0].text)
    assert(typeof scan.totalFindings === 'number')
    assert(Array.isArray(scan.findings))
    console.log(`  ✓ security_scan completed with ${scan.totalFindings} findings audited`)

    // 11. import_archive & manage_storage (lifecycle)
    console.log('\n[11/12] Testing: import_archive & manage_storage lifecycle...')
    const importCall = await sendRpc('tools/call', {
      name: 'import_archive',
      arguments: {
        filePath: 'sample-hars/nezuko-system.vercel.app-baseEmp.har',
        tags: ['mcp-qa-temp'],
      },
    })
    const importData = importCall.result as { content: { text: string }[] }
    const importedRes = JSON.parse(importData.content[0].text)
    const importedMeta = importedRes.imported
    assert(importedMeta.id, 'Import should return id')
    assert.strictEqual(importedMeta.entryCount, 31)
    assert(importedMeta.tags.includes('mcp-qa-temp'))
    const importedId = importedMeta.id
    console.log(`  ✓ import_archive created archive ID: ${importedId}`)

    // Tag management
    const tagCall = await sendRpc('tools/call', {
      name: 'manage_storage',
      arguments: { action: 'tag', archiveId: importedId, tags: ['qa-verified', 'extra-tag'] },
    })
    const tagData = tagCall.result as { content: { text: string }[] }
    assert(tagData.content[0].text.includes('qa-verified'))
    console.log('  ✓ manage_storage (action=tag) succeeded')

    // Delete management
    const delCall = await sendRpc('tools/call', {
      name: 'manage_storage',
      arguments: { action: 'delete', archiveId: importedId },
    })
    const delData = delCall.result as { content: { text: string }[] }
    assert(delData.content[0].text.includes('Deleted archive'))
    console.log('  ✓ manage_storage (action=delete) succeeded')

    // 12. open_in_ui
    console.log('\n[12/12] Testing: open_in_ui URL builder...')
    const testUiPort = 5188
    const openCall = await sendRpc('tools/call', {
      name: 'open_in_ui',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har', port: testUiPort },
    })
    const openData = openCall.result as { content: { text: string }[] }
    assert(openData.content[0].text.includes('archive='), 'Response text must include archive query parameter')
    console.log(`  ✓ open_in_ui output: ${openData.content[0].text}`)

    console.log('\n====================================================')
    console.log('   🎉 ALL 11 MCP TOOLS PASSED QA VERIFICATION!      ')
    console.log('====================================================\n')
  } finally {
    child.kill('SIGTERM')
    try {
      const { execSync } = await import('node:child_process')
      execSync('fuser -k 5188/tcp 2>/dev/null || true')
    } catch {}
  }
}

runFullMcpQa().catch((err) => {
  console.error('\n❌ MCP QA Test Suite FAILED:', err)
  process.exit(1)
})
