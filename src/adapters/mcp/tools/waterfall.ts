import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { analyzeHarPerformance } from '../../../features/summary/lib/insights.js'
import { resolveArchive } from '../../cli/storage.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerWaterfallTool(server: McpServer): void {
  server.tool(
    'analyze_waterfall',
    'Analyzes the request waterfall timeline to identify critical path bottlenecks: long TTFB stalls, slow DNS/TLS, uncompressed assets, render-blocking resources, and sequential dependency chains.',
    {
      archive: z.string().describe('Archive ID or filesystem path'),
    },
    async ({ archive }) => {
      try {
        debug('analyze_waterfall', { archive })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const insights = analyzeHarPerformance(har.entries)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  archiveId: id,
                  performanceScore: insights.score,
                  totalIssues: insights.totalIssues,
                  highSeverity: insights.highSeverityCount,
                  ttfbIssues: insights.ttfbIssuesCount,
                  uncompressedAssets: insights.uncompressedCount,
                  issues: insights.issues.slice(0, 30).map((i) => ({
                    type: i.issueType,
                    severity: i.severity,
                    title: i.title,
                    description: i.description,
                    url: i.url,
                    method: i.method,
                  })),
                },
                null,
                2,
              ),
            },
          ],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to analyze waterfall') }],
        }
      }
    },
  )
}
