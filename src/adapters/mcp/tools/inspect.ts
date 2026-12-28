import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { resolveArchive } from '../../cli/storage.js'
import { formatBytes, formatMs } from '../../../shared/lib/format.js'
import { ErrorCodes, formatError } from '../lib/errors.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

const DEFAULT_BODY_LIMIT = 10_000
const MAX_BODY_LIMIT = 50_000

interface BodyRange {
  bodyOffset?: number
  bodyLimit?: number
}

/** One part of a body. Position and full length are only given when a part was asked for. */
function bodyPart(body: string, { bodyOffset, bodyLimit }: BodyRange) {
  const offset = bodyOffset ?? 0
  const end = offset + (bodyLimit ?? DEFAULT_BODY_LIMIT)
  const part = { text: body.slice(offset, end), truncated: body.length > end }
  if (bodyOffset === undefined && bodyLimit === undefined) return part
  return { ...part, offset, fullLength: body.length }
}

export function registerInspectTool(server: McpServer): void {
  server.tool(
    'inspect_request',
    'Returns full details for a single network request by its entry index: request/response headers, cookies, query parameters, timing waterfall breakdown (DNS, TLS, TTFB, download), and request/response body text. Each body is cut to its first 10,000 characters; truncated is true while more follows. To read a longer body in parts, call again with bodyOffset and bodyLimit: the result then also gives offset and fullLength (in characters). Request headers are returned unredacted.',
    {
      archive: z.string().describe('Archive ID from list_archives, or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
      entryIndex: z.number().int().min(0).describe('Entry index (integer >= 0) from the `index` field of query_requests or the `entryIndex` field of get_roi_analysis results'),
      bodyOffset: z.number().int().min(0).optional().describe('First character of the request and response body to return (integer >= 0, default 0)'),
      bodyLimit: z.number().int().min(1).max(MAX_BODY_LIMIT).optional().describe('Maximum number of characters to return of each body (1-50000, default 10000); page with bodyOffset for more'),
    },
    async ({ archive, entryIndex, bodyOffset, bodyLimit }) => {
      try {
        debug('inspect_request', { archive, entryIndex, bodyOffset, bodyLimit })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const entry = har.entries.find((e) => e.index === entryIndex)
        if (!entry) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: formatError(
                  ErrorCodes.ENTRY_NOT_FOUND,
                  `Entry index ${entryIndex} not found in archive '${id}'. Archive has ${har.entries.length} entries (0-${har.entries.length - 1}).`,
                ),
              },
            ],
          }
        }

        const detail = {
          archiveId: id,
          index: entry.index,
          method: entry.method,
          url: entry.url.full,
          status: entry.status,
          statusText: entry.statusText,
          mimeType: entry.mimeType,
          resourceType: entry.resourceType,
          serverIPAddress: entry.serverIPAddress || undefined,
          connection: entry.connection || undefined,
          timings: {
            blocked: formatMs(Math.max(0, entry.timings.blocked)),
            dns: formatMs(Math.max(0, entry.timings.dns)),
            ssl: formatMs(Math.max(0, entry.timings.ssl)),
            connect: formatMs(Math.max(0, entry.timings.connect)),
            send: formatMs(Math.max(0, entry.timings.send)),
            wait: formatMs(Math.max(0, entry.timings.wait)),
            receive: formatMs(Math.max(0, entry.timings.receive)),
            total: formatMs(entry.time),
          },
          transferSize: formatBytes(entry.transferSize),
          bodySize: formatBytes(entry.bodySize),
          requestHeaders: entry.requestHeaders.map((h) => ({ name: h.name, value: h.value })),
          responseHeaders: entry.responseHeaders.map((h) => ({ name: h.name, value: h.value })),
          requestCookies: entry.requestCookies.length ? entry.requestCookies : undefined,
          responseCookies: entry.responseCookies.length ? entry.responseCookies : undefined,
          queryString: entry.queryString.length ? entry.queryString : undefined,
          postData: entry.hasPostData
            ? {
                mimeType: entry.postDataMimeType,
                ...bodyPart(entry.postDataText, { bodyOffset, bodyLimit }),
              }
            : undefined,
          responseBody: entry.bodyText
            ? {
                ...bodyPart(entry.bodyText, { bodyOffset, bodyLimit }),
                encoding: entry.encoding || undefined,
              }
            : undefined,
        }

        return { content: [{ type: 'text', text: JSON.stringify(detail, null, 2) }] }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to inspect request') }],
        }
      }
    },
  )
}
