# ADR 0004: Headless Transport Adapters over Feature Domain Logic

## Status
Accepted

## Context
Analysor offers multiple interfaces to interact with HAR data:
1. React Web GUI
2. Standalone Terminal CLI (`analysor`)
3. Model Context Protocol (MCP) Server for AI agents

Previously, `src/cli/` and `src/mcp/` directly reached into `src/lib/*`.

## Decision
Group CLI and MCP implementations under `src/adapters/`:
- `src/adapters/cli/`: Command-line arguments, ANSI formatting, server wrapper, command dispatchers.
- `src/adapters/mcp/`: JSON-RPC protocol, tool registry, tool handlers, error handling.

Adapters act purely as translation boundaries:
- They consume domain logic strictly through feature public APIs or feature `lib/` modules.
- Adapters must not contain core business algorithms (e.g. ROI scoring or secret detection); domain algorithms belong in features.

## Consequences
- Single source of truth for business logic across GUI, CLI, and MCP.
- Clear mental model: features provide capabilities, adapters adapt them to protocols/transports.
