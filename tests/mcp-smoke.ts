import { spawn } from 'node:child_process'
import readline from 'node:readline'
import assert from 'node:assert'

console.log('--- Analysor MCP Server Smoke Test ---')

async function runMcpSmoke() {
  const child = spawn('npx', ['tsx', 'bin/mcp.ts'], {
    cwd: process.cwd(),
    stdio: ['pipe', 'pipe', 'pipe'],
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
      }, 5000)
    })
  }

  function sendNotification(method: string, params: Record<string, unknown> = {}): void {
    const payload = JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n'
    child.stdin.write(payload)
  }

  try {
    // 1. Initialize
    console.log('Testing: initialize...')
    const initRes = await sendRpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'mcp-smoke-tester', version: '1.0.0' },
    })
    const initResult = initRes.result as { protocolVersion: string; serverInfo: { name: string } }
    assert.strictEqual(initResult.protocolVersion, '2024-11-05')
    assert.strictEqual(initResult.serverInfo.name, 'analysor-mcp')
    console.log('✓ MCP initialize succeeded')

    // Initialized notification
    sendNotification('notifications/initialized')

    // 2. tools/list
    console.log('Testing: tools/list...')
    const toolsRes = await sendRpc('tools/list', {})
    const toolsResult = toolsRes.result as { tools: { name: string }[] }
    const toolNames = new Set(toolsResult.tools.map((t) => t.name))
    const expectedTools = [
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

    for (const tool of expectedTools) {
      assert(toolNames.has(tool), `Tool '${tool}' must be registered`)
    }
    assert.strictEqual(toolNames.size, 11, 'All 11 MCP tools should be registered')
    console.log(`✓ All ${toolNames.size} MCP tools verified`)

    // 3. tools/call: get_archive_summary
    console.log('Testing: tools/call -> get_archive_summary...')
    const summaryCall = await sendRpc('tools/call', {
      name: 'get_archive_summary',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har' },
    })
    const summaryData = summaryCall.result as { content: { text: string }[] }
    const summaryParsed = JSON.parse(summaryData.content[0].text)
    assert.strictEqual(summaryParsed.totalRequests, 124, 'Total requests should be 124')
    assert.strictEqual(summaryParsed.okCount, 78, 'OK count should be 78 (aborted 2xx count as failed)')
    console.log('✓ get_archive_summary tool call passed')

    // 4. tools/call: get_roi_analysis (ROI Mode)
    console.log('Testing: tools/call -> get_roi_analysis...')
    const roiCall = await sendRpc('tools/call', {
      name: 'get_roi_analysis',
      arguments: { archive: 'sample-hars/nezuko-system.vercel.app-base.har', topN: 5 },
    })
    const roiData = roiCall.result as { content: { text: string }[] }
    const roiParsed = JSON.parse(roiData.content[0].text)
    assert(roiParsed.totalPageDurationMs > 0, 'Total duration should be positive')
    assert.strictEqual(roiParsed.topRoiTargets.length, 5, 'Should return top 5 targets')
    assert(roiParsed.topRoiTargets[0].roiScore > 50, 'Top ROI score should exceed 50')
    console.log('✓ get_roi_analysis tool call passed')

    console.log('\nAll Analysor MCP smoke tests passed successfully! ✓')
  } finally {
    child.kill('SIGTERM')
  }
}

runMcpSmoke().catch((err) => {
  console.error('MCP smoke test failed:', err)
  process.exit(1)
})
