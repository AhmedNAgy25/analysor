import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { importArchive, deleteArchive, tagArchive, pruneArchives } from '../../cli/storage.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerStorageTools(server: McpServer): void {
  server.tool(
    'import_archive',
    'Imports a capture from the filesystem into .analysor/archives/ (under the server working directory) for indexing and future analysis. Accepts .har, .json (Analysor extension export, converted to HAR), .har.gz, and a .zip containing exactly one .har. Returns the new archive id.',
    {
      filePath: z.string().describe('Absolute path to the .har, .json, .har.gz, or single-capture .zip file to import'),
      tags: z.array(z.string()).optional().describe('Optional tags to categorize the archive'),
    },
    async ({ filePath, tags }) => {
      try {
        debug('import_archive', { filePath, tags })
        const meta = importArchive(filePath, tags)
        return {
          content: [{ type: 'text', text: JSON.stringify({ imported: meta }, null, 2) }],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to import archive') }],
        }
      }
    },
  )

  server.tool(
    'manage_storage',
    'Manages the local .analysor/archives/ storage: delete an archive by id (ARCHIVE_NOT_FOUND if unknown), add tags to an archive, or prune old captures keeping the most recent keepCount (default 10).',
    {
      action: z.enum(['delete', 'tag', 'prune']).describe('Action to perform'),
      archiveId: z.string().optional().describe("Archive ID (required for 'delete' and 'tag' actions)"),
      tags: z.array(z.string()).optional().describe("Tags to add (for 'tag' action)"),
      keepCount: z.number().int().min(0).optional().describe("Number of most recent archives to keep (integer >= 0, default 10; for 'prune' action)"),
    },
    async ({ action, archiveId, tags, keepCount }) => {
      try {
        debug('manage_storage', { action, archiveId, tags, keepCount })
        switch (action) {
          case 'delete':
            if (!archiveId) {
              return { isError: true, content: [{ type: 'text', text: 'ARCHIVE_NOT_FOUND: archiveId is required for delete action' }] }
            }
            if (!deleteArchive(archiveId)) {
              return { isError: true, content: [{ type: 'text', text: `ARCHIVE_NOT_FOUND: No archive with id '${archiveId}'` }] }
            }
            return { content: [{ type: 'text', text: `Deleted archive: ${archiveId}` }] }

          case 'tag':
            if (!archiveId || !tags) {
              return { isError: true, content: [{ type: 'text', text: 'ARCHIVE_NOT_FOUND: archiveId and tags are required for tag action' }] }
            }
            tagArchive(archiveId, tags)
            return { content: [{ type: 'text', text: `Tagged ${archiveId} with: ${tags.join(', ')}` }] }

          case 'prune': {
            const deleted = pruneArchives(keepCount ?? 10)
            return {
              content: [
                {
                  type: 'text',
                  text: `Pruned ${deleted.length} archives. Deleted: ${deleted.join(', ') || 'none'}`,
                },
              ],
            }
          }
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Storage action failed') }],
        }
      }
    },
  )
}
