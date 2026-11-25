import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { analyzeHarPerformance } from '../../../features/summary/lib/insights.js'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { resolveArchive } from '../../cli/storage.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerWaterfallTool(server: McpServer): void {
  server.tool(
    'analyze_waterfall',
    'Returns a 0-100 performance health score with grade, four pillar scores (serverSpeed, latencyProfile, transferEfficiency, reliability), and a list of up to 30 issues (long TTFB, slow DNS, slow TLS, uncompressed text responses) with severity and URL. It does not compute a critical path, render-blocking resources, or dependency chains.',
    {
      archive: z.string().describe('Archive ID from list_archives, or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
      excludeNoise: z.boolean().default(true).describe('Filter out dev tooling (HMR, WebSockets, maps) and local background noise (default true). Loopback requests on a different port are noise unless the captured app made them (its own local API stays); pass false to include everything'),
    },
    async ({ archive, excludeNoise }) => {
      try {
        debug('analyze_waterfall', { archive, excludeNoise })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const primaryOrigin = detectPrimaryOrigin(har.entries)
        const entries = excludeNoise ? filterNoise(har.entries, {}, primaryOrigin) : har.entries
        const insights = analyzeHarPerformance(entries)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  archiveId: id,
                  performanceScore: insights.score,
                  grade: insights.grade,
                  pillars: {
                    serverSpeed: insights.pillars.serverSpeed.score,
                    latencyProfile: insights.pillars.latencyProfile.score,
                    transferEfficiency: insights.pillars.transferEfficiency.score,
                    reliability: insights.pillars.reliability.score,
                  },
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
