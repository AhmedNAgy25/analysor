#!/usr/bin/env node
import { runServer } from '../src/adapters/mcp/server'

process.on('SIGINT', () => process.exit(0))
process.on('SIGTERM', () => process.exit(0))

runServer().catch((err) => {
  console.error('Fatal MCP server error:', err)
  process.exit(1)
})
