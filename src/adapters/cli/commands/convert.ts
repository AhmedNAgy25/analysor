import fs from 'node:fs'
import path from 'node:path'
import { parseArgs, hasFlag } from '../args'
import { bold, green, cyan, red } from '../formatters'
import { detectFormatFromText } from '../../../features/ingest/lib/detect-format.js'
import { convertExtensionJsonToHar, type ExtensionJsonDoc } from '../../../features/ingest/lib/convert-extension-json.js'
import { MAX_HAR_BYTES } from '../../../features/ingest/lib/limits.js'
import { formatLimit } from '../../../shared/lib/format.js'

export async function run(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args)
  const inputPath = positional[0]
  const outputPath = positional[1]

  if (!inputPath) {
    console.error('Usage: analysor convert <input.json> [output.har] [--json]')
    process.exit(1)
  }

  const resolved = path.resolve(process.cwd(), inputPath)
  if (!fs.existsSync(resolved)) {
    console.error(`\n  ${red('Error:')} File not found: ${inputPath}\n`)
    process.exit(1)
  }

  const stat = fs.statSync(resolved)
  if (stat.size > MAX_HAR_BYTES) {
    console.error(
      `\n  ${red('Error:')} File exceeds size limit (${formatLimit(stat.size)} > ${formatLimit(MAX_HAR_BYTES)})\n`,
    )
    process.exit(1)
  }

  const rawText = fs.readFileSync(resolved, 'utf-8')
  const format = detectFormatFromText(rawText)

  if (format !== 'extension-json') {
    if (format === 'har') {
      console.error(
        `\n  ${red('Error:')} "${inputPath}" is already a HAR file. No conversion needed.\n`,
      )
    } else {
      console.error(
        `\n  ${red('Error:')} "${inputPath}" is not a recognized Analysor Extension JSON file.\n`,
      )
    }
    process.exit(1)
  }

  let doc: ExtensionJsonDoc
  try {
    doc = JSON.parse(rawText) as ExtensionJsonDoc
  } catch (err) {
    console.error(`\n  ${red('Error:')} Failed to parse JSON: ${err instanceof Error ? err.message : String(err)}\n`)
    process.exit(1)
  }

  const harDoc = convertExtensionJsonToHar(doc)
  const harJson = JSON.stringify(harDoc, null, 2)

  let defaultOutput = resolved
  if (/\.analysor\.json$/i.test(defaultOutput)) {
    defaultOutput = defaultOutput.replace(/\.analysor\.json$/i, '.har')
  } else if (/\.json$/i.test(defaultOutput)) {
    defaultOutput = defaultOutput.replace(/\.json$/i, '.har')
  } else {
    defaultOutput = `${defaultOutput}.har`
  }

  const out = outputPath ? path.resolve(process.cwd(), outputPath) : defaultOutput
  fs.writeFileSync(out, harJson, 'utf-8')

  if (hasFlag(flags, 'json')) {
    console.log(
      JSON.stringify(
        {
          input: path.basename(resolved),
          output: path.basename(out),
          entries: harDoc.log.entries.length,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(`\n  ${green('✓')} ${bold('Converted to HAR')}`)
    console.log(`  ──────────────────────────────────────────`)
    console.log(`  Input:    ${cyan(path.basename(resolved))}`)
    console.log(`  Output:   ${cyan(path.basename(out))}`)
    console.log(`  Entries:  ${harDoc.log.entries.length}`)
    console.log(``)
  }
}
