import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { filterEntries, DEFAULT_FILTER } from '../../../shared/lib/filter.js'
import { detectPrimaryOrigin, filterNoise } from '../../../shared/lib/noise-filter.js'
import { displayHost } from '../../../shared/lib/url.js'
import { resolveArchive } from '../../cli/storage.js'
import { formatBytes, formatMs } from '../../../shared/lib/format.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerQueryTool(server: McpServer): void {
  server.tool(
    'query_requests',
    'Searches and filters network requests in a HAR archive. Supports filtering by HTTP status, method, domain, MIME type, minimum duration, minimum size, and full-text search across URLs, headers, query params, and request/response bodies. Returns compact summaries (index, method, url, status, size, duration, TTFB) to conserve LLM context tokens; use the index of each result with inspect_request. Results are paged: limit 1-200 (default 30) with offset. Dev noise is excluded by default, so totals match the other tools; excludedNoise says how many matching requests were left out. Set excludeNoise=false to include them.',
    {
      archive: z.string().describe('Archive ID from list_archives, or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
      status: z
        .union([z.string(), z.number()])
        .optional()
        .transform((v) => (v != null ? String(v) : undefined))
        .describe("Status code filter: exact (e.g. 200, 404) or class prefix (e.g. '2', '2xx')"),
      method: z.string().optional().describe('HTTP method filter: GET, POST, PUT, DELETE, etc.'),
      domain: z.string().optional().describe('Exact host filter: localhost matches every port, localhost:5000 only that one'),
      type: z.string().optional().describe("Resource type: 'fetch/xhr', 'script', 'stylesheet', 'image', 'document', 'font'"),
      minDurationMs: z.number().optional().describe('Minimum request duration in milliseconds'),
      minSizeBytes: z.number().optional().describe('Minimum transfer size in bytes'),
      searchQuery: z.string().optional().describe('Full-text search across URL, headers, query params, and body content'),
      errorsOnly: z.boolean().default(false).describe('Show only failed requests (status >= 400 or network errors)'),
      pageRef: z.string().optional().describe('Page reference ID to filter requests belonging to a specific page'),
      excludeNoise: z.boolean().default(true).describe('Exclude dev tooling, browser noise and unrelated localhost services (same rule as the other tools)'),
      limit: z.number().int().min(1).max(200).default(30).describe('Maximum number of results to return (1-200); page with offset for more'),
      offset: z.number().int().min(0).default(0).describe('Offset for pagination'),
    },
    async ({ archive, status, method, domain, type, minDurationMs, minSizeBytes, searchQuery, errorsOnly, pageRef, excludeNoise, limit, offset }) => {
      try {
        debug('query_requests', { archive, status, method, domain, type, minDurationMs, minSizeBytes, searchQuery, errorsOnly, pageRef, excludeNoise, limit, offset })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)

        const filter = {
          ...DEFAULT_FILTER,
          q: searchQuery ?? '',
          status: status ?? '',
          method: method ?? '',
          type: type ?? '',
          domain: domain ?? '',
          minBytes: minSizeBytes != null ? String(minSizeBytes) : '',
          errorsOnly,
          pageRef: pageRef ?? '',
        }

        const matches = filterEntries(har.entries, filter).filter(
          (e) => minDurationMs == null || e.time >= minDurationMs,
        )
        // The origin comes from the whole capture, not from the filtered subset
        const primaryOrigin = detectPrimaryOrigin(har.entries)
        const results = excludeNoise ? filterNoise(matches, {}, primaryOrigin) : matches

        const total = results.length
        const paged = results.slice(offset, offset + limit)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  archiveId: id,
                  totalMatches: total,
                  excludedNoise: matches.length - total,
                  offset,
                  limit,
                  results: paged.map((e) => ({
                    index: e.index,
                    method: e.method,
                    url: e.url.full,
                    status: e.status,
                    statusText: e.statusText,
                    mimeType: e.mimeType,
                    resourceType: e.resourceType,
                    transferSize: e.transferSize,
                    transferSizeFormatted: formatBytes(e.transferSize),
                    durationMs: Math.round(e.time),
                    durationFormatted: formatMs(e.time),
                    ttfbMs: Math.round(e.timings.wait),
                    domain: displayHost(e.url),
                    error: e.error || undefined,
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
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to query requests') }],
        }
      }
    },
  )
}
