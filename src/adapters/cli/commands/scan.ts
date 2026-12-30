import { parseArgs, hasFlag } from '../args'
import { resolveArchive } from '../storage'
import { parseHar } from '../../../features/ingest/lib/har'
import { meetsSeverityThreshold, scanHarForSecrets, type SecuritySeverity } from '../../../features/security/lib/index'
import { bold, dim, cyan, green, red, yellow, printTable } from '../formatters'

function severityLabel(severity: SecuritySeverity): string {
  if (severity === 'high') return red('HIGH')
  return severity === 'medium' ? yellow('MEDIUM') : dim('LOW')
}

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const target = positional[0]
  const failOn = flags['fail-on']

  if (!target) {
    console.error('Usage: analysor scan <archive-id | file.har> [--fail-on high|medium|low] [--json]')
    process.exit(1)
  }
  if (failOn !== undefined && failOn !== 'high' && failOn !== 'medium' && failOn !== 'low') {
    throw new Error('--fail-on requires high, medium, or low')
  }

  const { id, raw } = resolveArchive(target)
  const har = parseHar(raw, id, raw.length)
  const result = scanHarForSecrets(har.entries)

  if (failOn && result.findings.some((finding) => meetsSeverityThreshold(finding.severity, failOn))) {
    process.exitCode = 2
  }

  if (hasFlag(flags, 'json')) {
    console.log(JSON.stringify(result, null, 2))
    return
  }

  console.log(`\n  🔒 ${bold('Security & Credentials Audit:')} ${cyan(id)}`)
  console.log(`  ─────────────────────────────────────────────────────────────`)

  if (result.totalFindings === 0) {
    console.log(`  ${green('✓')} No exposed credentials, secrets, or unredacted tokens found!\n`)
    return
  }

  console.log(
    `  Total Findings:   ${red(bold(String(result.totalFindings)))} ${dim(`(${result.highSeverityCount} high severity)`)}`,
  )
  console.log(`  Auth Headers:     ${result.authHeadersCount > 0 ? yellow(String(result.authHeadersCount)) : dim('0')}`)
  console.log(`  Exposed Cookies:  ${result.cookiesCount > 0 ? yellow(String(result.cookiesCount)) : dim('0')}`)
  console.log(`  Query Tokens:     ${result.queryTokensCount > 0 ? yellow(String(result.queryTokensCount)) : dim('0')}`)
  console.log(`  Body Secrets:     ${result.bodySecretsCount > 0 ? red(String(result.bodySecretsCount)) : dim('0')}`)
  console.log(``)

  const headers = ['SEVERITY', 'LOCATION', 'NAME', 'SNIPPET', 'SEEN', 'URL']
  const rows = result.findings.slice(0, 20).map((f) => [
    severityLabel(f.severity),
    cyan(f.location),
    bold(f.name.slice(0, 25)),
    yellow(f.valueSnippet.slice(0, 25)),
    dim(`×${f.occurrences}`),
    f.url.slice(0, 45),
  ])

  printTable(headers, rows)

  if (result.findings.length > 20) {
    console.log(`\n  ${dim(`... and ${result.findings.length - 20} more findings (use --json for full list)`)}`)
  }
  console.log(``)
}
