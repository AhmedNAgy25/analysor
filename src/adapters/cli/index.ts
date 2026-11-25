import { bold, red } from './formatters'
import { PACKAGE_VERSION } from '../lib/package'

export async function main(argv: string[] = process.argv.slice(2)): Promise<void> {
  const [cmd, ...args] = argv

  switch (cmd) {
    case 'import': {
      const { run } = await import('./commands/import')
      await run(args)
      break
    }
    case 'list':
    case 'ls': {
      const { run } = await import('./commands/list')
      await run(args)
      break
    }
    case 'summary': {
      const { run } = await import('./commands/summary')
      await run(args)
      break
    }
    case 'roi': {
      const { run } = await import('./commands/roi')
      await run(args)
      break
    }
    case 'diff': {
      const { run } = await import('./commands/diff')
      await run(args)
      break
    }
    case 'scan': {
      const { run } = await import('./commands/scan')
      await run(args)
      break
    }
    case 'view': {
      const { run } = await import('./commands/view')
      await run(args)
      break
    }
    case 'delete':
    case 'rm': {
      const { run } = await import('./commands/delete')
      await run(args)
      break
    }
    case 'tag':
    case 'untag': {
      const { run } = await import('./commands/tag')
      await run(args, cmd === 'untag' ? 'remove' : 'add')
      break
    }
    case 'prune': {
      const { run } = await import('./commands/prune')
      await run(args)
      break
    }
    case 'convert': {
      const { run } = await import('./commands/convert')
      await run(args)
      break
    }
    case 'mcp': {
      const { runServer } = await import('../mcp/server')
      await runServer()
      break
    }
    case 'version':
    case '-v':
    case '--version': {
      console.log(`analysor v${PACKAGE_VERSION}`)
      break
    }
    case 'help':
    case '-h':
    case '--help':
    case undefined: {
      const { run } = await import('./commands/help')
      await run()
      break
    }
    default: {
      console.error(`\n  ${red('Error:')} Unknown command ${bold(cmd)}`)
      console.error(`  Run ${bold('analysor help')} for a list of available commands.\n`)
      process.exit(1)
    }
  }
}

/**
 * Prints an error as one readable line and exits. The stack trace is shown
 * only when DEBUG mentions analysor, for bug reports.
 */
export function reportFatal(err: unknown): never {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`\n  ${red('Error:')} ${message}\n`)
  if (err instanceof Error && /analysor/i.test(process.env.DEBUG ?? '')) console.error(err.stack)
  process.exit(1)
}

if (process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')) {
  main().catch(reportFatal)
}
