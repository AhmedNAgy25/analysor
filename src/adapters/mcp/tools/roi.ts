import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { computeRoi } from '../../../features/summary/lib/roi.js'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { resolveArchive } from '../../cli/storage.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerRoiTool(server: McpServer): void {
  server.tool(
    'get_roi_analysis',
    'Identifies the highest-ROI performance optimization targets in a HAR archive. Ranks requests by impact score (0-100) based on duration outliers, TTFB stalls, payload bloat, and compression gaps. Returns topRoiTargets (each with entryIndex for inspect_request, category, potential savings and a recommendation), quickWins, and cumulative savings. Use this to find the few fixes with the biggest gain.',
    {
      archive: z.string().describe('Archive ID from list_archives, or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
      topN: z.number().int().min(1).max(50).default(10).describe('Number of top ROI targets to return (1-50)'),
      excludeNoise: z.boolean().default(true).describe('Filter out dev tooling (HMR, WebSockets, maps) and local background noise (default true). Loopback requests on a different port are noise unless the captured app made them (its own local API stays); pass false to include everything'),
      weights: z
        .object({
          duration: z.number().min(0).max(1).optional().describe('Weight for duration outlier (default 0.4)'),
          ttfb: z.number().min(0).max(1).optional().describe('Weight for TTFB stall (default 0.25)'),
          payload: z.number().min(0).max(1).optional().describe('Weight for payload bloat (default 0.15)'),
          timeShare: z.number().min(0).max(1).optional().describe('Weight for time share (default 0.1)'),
          compression: z.number().min(0).max(1).optional().describe('Weight for compression miss (default 0.05)'),
          duplicate: z.number().min(0).max(1).optional().describe('Weight for duplicate (default 0.05)'),
        })
        .optional()
        .describe('Optional custom weights for ROI scoring. If omitted, defaults are used.'),
      thresholds: z
        .object({
          ttfbRatio: z.number().min(0).max(1).optional().describe('TTFB ratio threshold (default 0.6)'),
          ttfbMs: z.number().min(0).optional().describe('TTFB ms threshold (default 500)'),
          payloadBytes: z.number().min(0).optional().describe('Payload bytes threshold (default 1000000)'),
        })
        .optional()
        .describe('Optional custom thresholds for categorization.'),
    },
    async ({ archive, topN, excludeNoise, weights, thresholds }) => {
      try {
        debug('get_roi_analysis', { archive, topN, excludeNoise, weights, thresholds })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const primaryOrigin = detectPrimaryOrigin(har.entries)
        const entries = excludeNoise ? filterNoise(har.entries, {}, primaryOrigin) : har.entries
        const roi = computeRoi(entries, {
          weights: weights ?? undefined,
          thresholds: thresholds ?? undefined,
        })

        const result = {
          archiveId: id,
          totalPageDurationMs: roi.totalPageDurationMs,
          medianDurationMs: roi.medianDurationMs,
          topRoiTargets: roi.topRoiTargets.slice(0, topN),
          quickWins: roi.quickWins,
          cumulativeSavingsMs: roi.cumulativeSavingsMs,
          cumulativeSavingsPercent: roi.cumulativeSavingsPercent,
        }

        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to compute ROI analysis') }],
        }
      }
    },
  )
}
