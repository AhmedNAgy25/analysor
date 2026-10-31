import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { listArchives } from '../../cli/storage.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerListTool(server: McpServer): void {
  server.tool(
    'list_archives',
    'Lists captured HAR archives stored in .analysor/archives/ under the server\'s working directory (the folder the MCP server was started in) with metadata including ID, filename, capture date, URL, entry count, file size, and tags.',
    {
      tag: z.string().optional().describe('Filter archives by tag name'),
      limit: z.number().int().min(1).max(200).default(50).describe('Maximum number of archives to return (1-200)'),
    },
    async ({ tag, limit }) => {
      try {
        debug('list_archives', { tag, limit })
        const archives = listArchives(tag ? { tag } : undefined).slice(0, limit)
        return {
          content: [{ type: 'text', text: JSON.stringify(archives, null, 2) }],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to list archives') }],
        }
      }
    },
  )
}
