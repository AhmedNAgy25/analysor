import { bold, dim, cyan } from '../formatters'

export async function run(): Promise<void> {
  console.log(`
  ${bold('Analysor CLI')} — Developer Toolkit for HTTP Archive (HAR) Inspection

  ${bold('USAGE')}
    ${cyan('analysor')} <command> [options]

  ${bold('COMMANDS')}
    ${cyan('import')} <file> [--tag <tag>]       Import a .har file into project storage (.analysor/archives/)
    ${cyan('list')} [--tag <tag>] [--json]       List all recorded archives in local storage
    ${cyan('summary')} <archive> [--include-noise] [--json] Display summary metrics, percentiles & breakouts
    ${cyan('roi')} <archive> [--top <n>] [--include-noise] [--json] Hunt high-impact performance bottlenecks (ROI Mode)
    ${cyan('diff')} <base> <target> [--include-noise] [--json] Compare two captures and report latency/size regressions
    ${cyan('scan')} <archive> [--json]           Security audit for leaked tokens, secrets, and credentials
    ${cyan('delete')} <archive>                  Delete an archive from project storage
    ${cyan('tag')} <archive> <tags...>           Add or remove tags (--remove <tag>) from an archive
    ${cyan('prune')} [--keep <n>] [--json]       Prune old archives, retaining the most recent N captures
    ${cyan('convert')} <input> [output] [--json] Convert extension JSON capture to standard HAR 1.2
    ${cyan('view')} [archive] [--port <port>]    Launch the Web GUI in browser with archive pre-loaded
    ${cyan('mcp')}                               Start the Model Context Protocol (MCP) server for AI agents
    ${cyan('help')}                              Show this help information
    ${cyan('version')}                           Show current version

  ${bold('EXAMPLES')}
    ${dim('# Import a downloaded HAR file')}
    analysor import ~/Downloads/capture.har --tag baseline

    ${dim('# List all captures')}
    analysor list

    ${dim('# Find 22s bottlenecks & high-ROI fixes')}
    analysor roi 2026-09-05-auth

    ${dim('# Launch the visual GUI in your browser')}
    analysor view 2026-09-05-auth

    ${dim('# Start MCP server for Cursor / Anti-Gravity')}
    analysor mcp
`)
}
