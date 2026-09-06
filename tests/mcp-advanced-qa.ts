import { spawn } from 'node:child_process'
import readline from 'node:readline'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

console.log('====================================================')
console.log('   Analysor MCP Advanced Concurrency & Error QA     ')
console.log('====================================================\n')

async function runAdvancedQa() {
  const child = spawn('npx', ['tsx', 'bin/mcp.ts'], {
    cwd: process.cwd(),
    stdio: ['pipe', 'pipe', 'pipe'],
  })

  // Capture stderr to check for unhandled exceptions
  let stderrOutput = ''
  child.stderr.on('data', (chunk) => {
    stderrOutput += chunk.toString()
  })

  const rl = readline.createInterface({
    input: child.stdout,
    crlfDelay: Infinity,
  })

  let msgId = 1
  const pendingRequests = new Map<number, { resolve: (res: Record<string, unknown>) => void; reject: (err: Error) => void }>()

  rl.on('line', (line) => {
    if (!line.trim().startsWith('{')) return
    try {
      const parsed = JSON.parse(line)
      if (parsed.id && pendingRequests.has(parsed.id)) {
        const handler = pendingRequests.get(parsed.id)!
        pendingRequests.delete(parsed.id)
        handler.resolve(parsed)
      }
    } catch (err) {
      console.error('Failed to parse line as JSON:', line, err)
    }
  })

  function sendRpc(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = msgId++
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, { resolve, reject })
      child.stdin.write(payload, (err) => {
        if (err) {
          pendingRequests.delete(id)
          reject(err)
        }
      })
      setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id)
          reject(new Error(`Timeout waiting for response to ${method} (id=${id})`))
        }
      }, 10000)
    })
  }

  function sendNotification(method: string, params: Record<string, unknown> = {}): void {
    const payload = JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n'
    child.stdin.write(payload)
  }

  try {
    // 1. Handshake
    console.log('[Phase 1] Handshake & Initialization...')
    const initRes = await sendRpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'advanced-qa-tester', version: '2.0.0' },
    })
    assert(initRes.result, 'Initialization failed')
    sendNotification('notifications/initialized')
    console.log('  ✓ Initialized successfully')

    // 2. Concurrency Stress Test
    console.log('\n[Phase 2] Concurrent Tool Requests Stress Test (15 parallel calls)...')
    const validArchive = 'sample-hars/nezuko-system.vercel.app-base.har'
    const targetArchive = 'sample-hars/nezuko-system.vercel.app-baseEmp.har'

    const concurrentCalls = [
      sendRpc('tools/call', { name: 'list_archives', arguments: {} }),
      sendRpc('tools/call', { name: 'get_archive_summary', arguments: { archive: validArchive } }),
      sendRpc('tools/call', { name: 'get_roi_analysis', arguments: { archive: validArchive, topN: 3 } }),
      sendRpc('tools/call', { name: 'query_requests', arguments: { archive: validArchive, limit: 5 } }),
      sendRpc('tools/call', { name: 'inspect_request', arguments: { archive: validArchive, entryIndex: 0 } }),
      sendRpc('tools/call', { name: 'analyze_waterfall', arguments: { archive: validArchive } }),
      sendRpc('tools/call', { name: 'compare_archives', arguments: { baseArchive: validArchive, targetArchive } }),
      sendRpc('tools/call', { name: 'security_scan', arguments: { archive: validArchive } }),
      sendRpc('tools/call', { name: 'get_archive_summary', arguments: { archive: targetArchive } }),
      sendRpc('tools/call', { name: 'get_roi_analysis', arguments: { archive: targetArchive, topN: 2 } }),
      sendRpc('tools/call', { name: 'query_requests', arguments: { archive: validArchive, status: 200, limit: 3 } }),
      sendRpc('tools/call', { name: 'inspect_request', arguments: { archive: validArchive, entryIndex: 1 } }),
      sendRpc('tools/call', { name: 'analyze_waterfall', arguments: { archive: targetArchive } }),
      sendRpc('tools/call', { name: 'security_scan', arguments: { archive: targetArchive } }),
      sendRpc('tools/call', { name: 'open_in_ui', arguments: { archive: validArchive, port: 5199 } }),
    ]

    const startTime = Date.now()
    const concurrentResults = await Promise.all(concurrentCalls)
    const elapsed = Date.now() - startTime
    console.log(`  ✓ All 15 concurrent calls resolved in ${elapsed}ms without deadlock or dropped messages`)

    // Verify all returned successful responses with expected result schemas
    for (let i = 0; i < concurrentResults.length; i++) {
      const res = concurrentResults[i]
      assert(res.result, `Call index ${i} did not return result`)
      const resultObj = res.result as { isError?: boolean; content?: { text: string }[] }
      assert(!resultObj.isError, `Call index ${i} unexpectedly returned isError: true`)
      assert(resultObj.content && resultObj.content.length > 0, `Call index ${i} returned empty content`)
      assert(resultObj.content[0].text.length > 0, `Call index ${i} returned empty text`)
    }
    console.log('  ✓ Verified 15/15 concurrent responses contain valid payload content')

    // 3. Error Recovery on Invalid Archive IDs across all tools
    console.log('\n[Phase 3] Error Handling & Recovery on Invalid Archive IDs...')
    const invalidId = 'non-existent-archive-xyz-999'
    const traversalId = '../../../../etc/passwd'
    const malformedHarPath = path.join(process.cwd(), '.analysor', 'archives', 'malformed-test.har')

    // Create a temporary corrupted HAR file
    fs.writeFileSync(malformedHarPath, '{"log": {"invalidJson": ')

    const errorTests: { name: string; tool: string; args: Record<string, unknown>; expectedPattern: string }[] = [
      {
        name: 'get_archive_summary with missing ID',
        tool: 'get_archive_summary',
        args: { archive: invalidId },
        expectedPattern: 'Failed to get summary',
      },
      {
        name: 'get_archive_summary with path traversal ID',
        tool: 'get_archive_summary',
        args: { archive: traversalId },
        expectedPattern: 'Failed to get summary',
      },
      {
        name: 'get_roi_analysis with missing ID',
        tool: 'get_roi_analysis',
        args: { archive: invalidId },
        expectedPattern: 'Failed to compute ROI analysis',
      },
      {
        name: 'query_requests with missing ID',
        tool: 'query_requests',
        args: { archive: invalidId },
        expectedPattern: 'Failed to query requests',
      },
      {
        name: 'inspect_request with missing ID',
        tool: 'inspect_request',
        args: { archive: invalidId, entryIndex: 0 },
        expectedPattern: 'Failed to inspect request',
      },
      {
        name: 'inspect_request with out-of-bounds entryIndex',
        tool: 'inspect_request',
        args: { archive: validArchive, entryIndex: 999999 },
        expectedPattern: 'Entry index 999999 not found',
      },
      {
        name: 'analyze_waterfall with missing ID',
        tool: 'analyze_waterfall',
        args: { archive: invalidId },
        expectedPattern: 'Failed to analyze waterfall',
      },
      {
        name: 'compare_archives with missing baseArchive',
        tool: 'compare_archives',
        args: { baseArchive: invalidId, targetArchive: validArchive },
        expectedPattern: 'Failed to compare archives',
      },
      {
        name: 'compare_archives with missing targetArchive',
        tool: 'compare_archives',
        args: { baseArchive: validArchive, targetArchive: invalidId },
        expectedPattern: 'Failed to compare archives',
      },
      {
        name: 'security_scan with missing ID',
        tool: 'security_scan',
        args: { archive: invalidId },
        expectedPattern: 'Failed to scan archive',
      },
      {
        name: 'import_archive with non-existent file',
        tool: 'import_archive',
        args: { filePath: '/non/existent/path/never-existed.har' },
        expectedPattern: 'Failed to import archive',
      },
      {
        name: 'manage_storage (delete) with missing archiveId',
        tool: 'manage_storage',
        args: { action: 'delete' },
        expectedPattern: 'archiveId is required for delete action',
      },
      {
        name: 'manage_storage (tag) with missing tags',
        tool: 'manage_storage',
        args: { action: 'tag', archiveId: validArchive },
        expectedPattern: 'archiveId and tags are required for tag action',
      },
      {
        name: 'get_archive_summary with corrupt/malformed HAR',
        tool: 'get_archive_summary',
        args: { archive: malformedHarPath },
        expectedPattern: 'Failed to get summary',
      },
    ]

    for (const test of errorTests) {
      const res = await sendRpc('tools/call', { name: test.tool, arguments: test.args })
      const resultObj = res.result as { isError?: boolean; content: { text: string }[] }
      assert(resultObj.isError === true, `[${test.name}] Expected isError: true`)
      const errorText = resultObj.content[0]?.text ?? ''
      assert(
        errorText.includes(test.expectedPattern),
        `[${test.name}] Error text "${errorText}" should include "${test.expectedPattern}"`
      )
      console.log(`  ✓ Handled error gracefully: ${test.name}`)
    }

    // Clean up malformed test file
    if (fs.existsSync(malformedHarPath)) {
      fs.unlinkSync(malformedHarPath)
    }

    // 4. Resilience check: Server operates normally immediately following errors
    console.log('\n[Phase 4] Post-Error Health & Self-Healing Verification...')
    const postHealthCall = await sendRpc('tools/call', {
      name: 'get_archive_summary',
      arguments: { archive: validArchive },
    })
    const postHealthRes = postHealthCall.result as { isError?: boolean; content: { text: string }[] }
    assert(!postHealthRes.isError, 'Server failed to process normal request after error tests')
    const summaryParsed = JSON.parse(postHealthRes.content[0].text)
    assert.strictEqual(summaryParsed.totalRequests, 124)
    console.log('  ✓ Server immediately and flawlessly processed valid requests after heavy error bombardment')

    console.log('\n====================================================')
    console.log('   🎉 CONCURRENCY & ERROR RECOVERY QA COMPLETED!   ')
    console.log('====================================================\n')
  } finally {
    child.kill('SIGTERM')
  }
}

runAdvancedQa().catch((err) => {
  console.error('\n❌ Advanced QA failed:', err)
  process.exit(1)
})
