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
    'Scans a HAR archive for exposed secrets: credential request headers (Bearer/Basic/API keys), cookies, sensitive query parameters, request payloads, and response bodies (token/secret/password-style JSON keys and known secret value patterns; base64 bodies are skipped). Identical values are merged, so counts are distinct findings and occurrences says how often each was seen; harmless preference cookies (locale, theme) are ignored. Returns total and high-severity counts, a breakdown (authHeaders, cookies, queryTokens, bodySecrets) and up to 50 findings, most harmful first, with severity (high/medium/low) and a truncated value snippet.',
    {
      archive: z.string().describe('Archive ID from list_archives, or filesystem path to a .har, .json (Analysor extension export), .har.gz, or single-capture .zip file'),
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
                  highSeverity: result.highSeverityCount,
                  breakdown: {
                    authHeaders: result.authHeadersCount,
                    cookies: result.cookiesCount,
                    queryTokens: result.queryTokensCount,
                    bodySecrets: result.bodySecretsCount,
                  },
                  findings: result.findings.slice(0, 50).map((f) => ({
                    severity: f.severity,
                    occurrences: f.occurrences,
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
