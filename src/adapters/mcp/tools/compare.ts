import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { computeStats } from '../../../features/summary/lib/stats.js'
import { diffHars } from '../../../features/compare/lib/diff.js'
import { resolveArchive } from '../../cli/storage.js'
import { formatBytes, formatMs, formatDeltaBytes, formatDeltaMs } from '../../../shared/lib/format.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerCompareTool(server: McpServer): void {
  server.tool(
    'compare_archives',
    'Compares two HAR archives (baseline vs current). Requests are matched by METHOD + URL with common cache-buster query params (_rsc, _, _t, _ts, cb, cachebust, nocache, rnd, rand, timestamp, etc.) ignored. Reports added and removed requests, and matched requests that changed: status differs, or time shifts by >=100 ms and >=25%, or size shifts by >=512 B and >=10%. Lists are capped at 20 each; summary gives full counts. Does not filter dev noise.',
    {
      baseArchive: z.string().describe('Baseline archive ID or filesystem path (.har, .json extension export, .har.gz, or single-capture .zip)'),
      targetArchive: z.string().describe('Target/current archive ID or filesystem path (.har, .json extension export, .har.gz, or single-capture .zip)'),
    },
    async ({ baseArchive, targetArchive }) => {
      try {
        debug('compare_archives', { baseArchive, targetArchive })
        const baseRaw = resolveArchive(baseArchive)
        const targetRaw = resolveArchive(targetArchive)
        const harA = parseHar(baseRaw.raw, baseRaw.id, baseRaw.raw.length)
        const harB = parseHar(targetRaw.raw, targetRaw.id, targetRaw.raw.length)
        const statsA = computeStats(harA)
        const statsB = computeStats(harB)
        const diff = diffHars(harA.entries, harB.entries)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  baseline: {
                    id: baseRaw.id,
                    requests: statsA.total,
                    bytes: formatBytes(statsA.totalBytes),
                    avgTime: formatMs(statsA.avgTime),
                  },
                  target: {
                    id: targetRaw.id,
                    requests: statsB.total,
                    bytes: formatBytes(statsB.totalBytes),
                    avgTime: formatMs(statsB.avgTime),
                  },
                  deltas: {
                    requestsDelta: statsB.total - statsA.total,
                    bytesDelta: formatDeltaBytes(statsB.totalBytes - statsA.totalBytes),
                    avgTimeDelta: formatDeltaMs(statsB.avgTime - statsA.avgTime),
                  },
                  added: diff.added.slice(0, 20).map((d) => ({
                    key: d.key,
                    status: d.b?.status,
                    time: formatMs(d.b?.time ?? 0),
                  })),
                  removed: diff.removed.slice(0, 20).map((d) => ({
                    key: d.key,
                    status: d.a?.status,
                    time: formatMs(d.a?.time ?? 0),
                  })),
                  changed: diff.changed.slice(0, 20).map((d) => ({
                    key: d.key,
                    statusChange: d.a?.status !== d.b?.status ? `${d.a?.status} → ${d.b?.status}` : undefined,
                    timeDelta: formatDeltaMs((d.b?.time ?? 0) - (d.a?.time ?? 0)),
                    sizeDelta: formatDeltaBytes((d.b?.transferSize ?? 0) - (d.a?.transferSize ?? 0)),
                  })),
                  summary: {
                    addedCount: diff.added.length,
                    removedCount: diff.removed.length,
                    changedCount: diff.changed.length,
                  },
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
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to compare archives') }],
        }
      }
    },
  )
}
