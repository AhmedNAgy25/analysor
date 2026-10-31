# ADR 0005: Browser vs Node Runtime Boundary & Exclusion Enforcement

## Status
Accepted

## Context
Analysor runs in both browser and Node.js environments:
- Browser: DOM, IndexedDB, Web Workers (`Worker`), Web Storage (`localStorage`), `document`.
- Node.js (CLI / MCP): Filesystem, standard I/O, process signals, child processes.

Universal domain logic (`roi`, `diff`, `scanner`, `har` parser) must execute in both runtimes without accessing browser-specific globals.

## Decision
Maintain explicit boundary separation via `tsconfig.cli.json`:
1. Exclude all browser-only modules in `tsconfig.cli.json` (e.g. `useFocusTrap`, `theme`, `toast`, `storage`, `parseClient`, `parseWorker`, `prettyHtml`).
2. Web Worker instantiation in `parseClient.ts` uses `new URL('./parseWorker.ts', import.meta.url)` with Vite worker resolution, keeping worker logic co-located in Ingest.
3. Node adapters import only universal domain libraries.

## Consequences
- Prevents accidental usage of browser globals in CLI/MCP tools.
- Strict type-checking via dual compilation targets (`tsconfig.app.json` and `tsconfig.cli.json`).

## Update (2026-10-31)
The decision is unchanged; two implementation notes for readers:
- `src/features/shell/lib/tabHash.ts` (URL hash to tab mapping, reads `location`) is browser-only and is listed in the `tsconfig.cli.json` exclusion list.
- `src/features/ingest/lib/decompress-core.ts` is a Node-safe module (no DOM APIs) shared by the browser upload path (`decompress.ts` wraps it for `File`) and the CLI/MCP, which use its `harTextFromBytes`.
