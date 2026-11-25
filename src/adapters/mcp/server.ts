#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { registerListTool } from './tools/list.js'
import { registerSummaryTool } from './tools/summary.js'
import { registerRoiTool } from './tools/roi.js'
import { registerQueryTool } from './tools/query.js'
import { registerInspectTool } from './tools/inspect.js'
import { registerWaterfallTool } from './tools/waterfall.js'
import { registerCompareTool } from './tools/compare.js'
import { registerSecurityTool } from './tools/security.js'
import { registerStorageTools } from './tools/storage.js'
import { registerUiTool } from './tools/ui.js'
import { PACKAGE_VERSION } from '../lib/package.js'

export const server = new McpServer({
  name: 'analysor-mcp',
  version: PACKAGE_VERSION,
})

registerListTool(server)
registerSummaryTool(server)
registerRoiTool(server)
registerQueryTool(server)
registerInspectTool(server)
registerWaterfallTool(server)
registerCompareTool(server)
registerSecurityTool(server)
registerStorageTools(server)
registerUiTool(server)

export async function runServer() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(`✓ Analysor MCP Server v${PACKAGE_VERSION} running on stdio transport`)
}

// When run directly as script
if (process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  process.on('SIGINT', () => process.exit(0))
  process.on('SIGTERM', () => process.exit(0))
  runServer().catch((err) => {
    console.error('Fatal MCP server error:', err)
    process.exit(1)
  })
}
