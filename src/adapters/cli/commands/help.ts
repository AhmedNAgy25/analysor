import { bold, dim, cyan } from '../formatters'

export async function run(): Promise<void> {
  console.log(`
  ${bold('Analysor CLI')} — Developer Toolkit for HTTP Archive (HAR) Inspection

  ${bold('USAGE')}
    ${cyan('analysor')} <command> [options]

  ${bold('COMMANDS')}
    ${cyan('import')} <file> [--tag <tag>] [--json]   Import a capture into ./.analysor/archives/ (.har, .json, .har.gz/.gz, or a .zip holding one .har)
    ${cyan('list')} [--tag <tag>] [--json]            List archives stored in the current folder (alias: ls)
    ${cyan('summary')} <archive> [--include-noise] [--json] Display summary metrics, status/domain breakouts & slowest requests
    ${cyan('roi')} <archive> [--top <n>] [--include-noise] [--json] Hunt high-impact performance bottlenecks (ROI Mode)
    ${cyan('diff')} <base> <target> [--include-noise] [--json] Compare two captures and report latency/size regressions
    ${cyan('scan')} <archive> [--fail-on high|medium|low] [--json] Audit for leaked credentials
    ${cyan('delete')} <archive>                       Delete an archive from project storage (alias: rm)
    ${cyan('tag')} <archive> <tags...>                Add tags to an archive (--remove <tag> removes one)
    ${cyan('untag')} <archive> <tags...>              Remove the listed tags from an archive
    ${cyan('prune')} [--keep <n>] [--json]            Prune old archives, retaining the most recent N captures (default 10)
    ${cyan('convert')} <input> [output] [--json]      Convert extension JSON capture to standard HAR 1.2
    ${cyan('view')} [archive | file] [--port <port>] [--open] Serve the Web GUI (default port 5176); --open launches the browser
    ${cyan('mcp')}                                    Start the Model Context Protocol (MCP) server for AI agents
    ${cyan('help')}                                   Show this help information (also -h, --help)
    ${cyan('version')}                                Show current version (also -v, --version)

  ${bold('NOTES')}
    <archive> is a stored archive id or a file path.
    --json, --include-noise (alias --raw), --open and --no-open never take a value,
    so ${dim('analysor summary --json <id>')} works. ${dim('--key=value')} is also accepted.
    scan --fail-on exits 2 if any finding meets or exceeds the chosen severity.
    Errors print one line and exit 1; set ${dim('DEBUG=analysor')} to include the stack trace.

  ${bold('EXAMPLES')}
    ${dim('# Import a downloaded HAR file')}
    analysor import ~/Downloads/capture.har --tag baseline

    ${dim('# List all captures')}
    analysor list

    ${dim('# Find 22s bottlenecks & high-ROI fixes')}
    analysor roi 2026-09-05-auth

    ${dim('# Launch the visual GUI and open it in your browser')}
    analysor view 2026-09-05-auth --open

    ${dim('# Start MCP server for Claude Code / Anti-Gravity / OpenCode')}
    analysor mcp
`)
}
