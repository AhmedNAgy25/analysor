import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { computeStats } from '../../../features/summary/lib/stats.js'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { resolveArchive } from '../../cli/storage.js'
import { formatBytes, formatMs } from '../../../shared/lib/format.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerSummaryTool(server: McpServer): void {
  server.tool(
    'get_archive_summary',
    'Returns high-level performance metrics for a HAR archive: total requests, data transferred, timing stats (total, average, median, p90, p95, p99, max), status code distribution, domain breakdown, top 5 slowest/largest requests, and up to 10 failed requests. Start here to get an overview, then drill down with query_requests.',
    {
      archive: z.string().describe('Archive ID from list_archives or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
      excludeNoise: z.boolean().default(true).describe('Filter out dev tooling (HMR, WebSockets, maps) and local background noise (default true). Loopback requests on a different port are noise unless the captured app made them (its own local API stays); pass false to include everything'),
    },
    async ({ archive, excludeNoise }) => {
      try {
        debug('get_archive_summary', { archive, excludeNoise })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const primaryOrigin = detectPrimaryOrigin(har.entries)
        const entries = excludeNoise ? filterNoise(har.entries, {}, primaryOrigin) : har.entries
        const stats = computeStats(entries)

        const times = entries.map((e) => e.time).sort((a, b) => a - b)
        const p = (pct: number) => (times.length ? times[Math.floor((times.length * pct) / 100)] ?? 0 : 0)

        const summary = {
          archiveId: id,
          fileName: har.fileName,
          totalRequests: stats.total,
          totalTransferred: formatBytes(stats.totalBytes),
          totalTransferredBytes: stats.totalBytes,
          timing: {
            total: formatMs(stats.totalTime),
            average: formatMs(stats.avgTime),
            median: formatMs(stats.medianTime),
            p90: formatMs(p(90)),
            p95: formatMs(p(95)),
            p99: formatMs(p(99)),
            max: formatMs(stats.maxTime),
          },
          statusBreakdown: stats.byStatus.map((b) => ({ status: b.key, count: b.count })),
          methodBreakdown: stats.byMethod.map((b) => ({ method: b.key, count: b.count })),
          domainBreakdown: stats.byDomain.map((b) => ({
            domain: b.key,
            count: b.count,
            bytes: formatBytes(b.bytes),
          })),
          typeBreakdown: stats.byType.map((b) => ({ type: b.key, count: b.count })),
          okCount: stats.okCount,
          errorCount: stats.errCount,
          slowestRequests: stats.slowest.slice(0, 5).map((e) => ({
            url: e.url.full,
            method: e.method,
            status: e.status,
            time: formatMs(e.time),
            bytes: formatBytes(e.transferSize),
          })),
          largestRequests: stats.largest.slice(0, 5).map((e) => ({
            url: e.url.full,
            method: e.method,
            status: e.status,
            bytes: formatBytes(e.transferSize),
            time: formatMs(e.time),
          })),
          failedRequests: stats.failed.slice(0, 10).map((e) => ({
            url: e.url.full,
            method: e.method,
            status: e.status,
            error: e.error || e.statusText,
          })),
        }

        return { content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }] }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to get summary') }],
        }
      }
    },
  )
}
