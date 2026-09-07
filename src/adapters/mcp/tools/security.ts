import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { parseHar } from '../../../features/ingest/lib/har.js'
import { resolveArchive } from '../../cli/storage.js'
import { scanHarForSecrets } from '../../../features/security/lib/index.js'
import { classifyAndFormat } from '../lib/errors.js'
import { debug } from '../lib/logger.js'

export function registerSecurityTool(server: McpServer): void {
  server.tool(
    'security_scan',
    'Scans a HAR archive for exposed secrets, credentials, and security issues: leaked API keys, Bearer/Basic auth tokens, session cookies, sensitive query parameters, and credential payloads.',
    {
      archive: z.string().describe('Archive ID or filesystem path'),
    },
    async ({ archive }) => {
      try {
        debug('security_scan', { archive })
        const { id, raw } = resolveArchive(archive)
        const har = parseHar(raw, id, raw.length)
        const result = scanHarForSecrets(har.entries)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  archiveId: id,
                  totalFindings: result.totalFindings,
                  breakdown: {
                    authHeaders: result.authHeadersCount,
                    cookies: result.cookiesCount,
                    queryTokens: result.queryTokensCount,
                    bodySecrets: result.bodySecretsCount,
                  },
                  findings: result.findings.slice(0, 50).map((f) => ({
                    url: f.url,
                    method: f.method,
                    location: f.location,
                    name: f.name,
                    snippet: f.valueSnippet,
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
          content: [{ type: 'text', text: classifyAndFormat(err, 'Failed to scan archive') }],
        }
      }
    },
  )
}
