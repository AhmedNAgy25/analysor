# Analysor — Agent Guidelines & Tooling Reference

Welcome to the **Analysor** repository. Analysor is a privacy-first, offline HTTP Archive (`.har`) intelligence platform with a Web GUI, a standalone CLI, an MCP server, and a Chrome Extension.

---

## 🛠️ Integrated Tooling for AI Agents

### 1. Model Context Protocol (MCP) Server
- **Server Entrypoint**: `bin/mcp.ts`
- **Transport**: stdio JSON-RPC 2.0
- **Configuration Files**:
  - **Antigravity**: `.agents/plugins/analysor/mcp_config.json` & `~/.gemini/config/mcp_config.json`
  - **Cursor**: `.cursor/mcp.json`
  - **OpenCode**: `.opencode/opencode.json`
  - **Claude Code**: `.mcp.json`, `.claude/settings.json`, `.claude/skills/analysor` → `.agents/skills/analysor`, `CLAUDE.md` → `@AGENTS.md`
- **11 Registered Tools**: `list_archives`, `get_archive_summary`, `get_roi_analysis`, `query_requests`, `inspect_request`, `analyze_waterfall`, `compare_archives`, `security_scan`, `import_archive`, `manage_storage`, `open_in_ui`.

### 2. Standalone CLI (`analysor`)
Execute directly in terminal via `npx tsx bin/analysor.ts <command>`:
- `npx tsx bin/analysor.ts roi <archive> [--top 5] [--json]` — High-ROI bottleneck hunter
- `npx tsx bin/analysor.ts summary <archive> [--json]` — Metrics & percentiles
- `npx tsx bin/analysor.ts diff <base> <target> [--json]` — Regressions & deltas
- `npx tsx bin/analysor.ts scan <archive> [--json]` — Security token audit
- `npx tsx bin/analysor.ts list [--json]` — List local archives
- `npx tsx bin/analysor.ts import <file> [--tag <tag>]` — Store & index capture
- `npx tsx bin/analysor.ts delete <id>` — Delete capture
- `npx tsx bin/analysor.ts tag <id> <tags...>` — Manage tags
- `npx tsx bin/analysor.ts prune [--keep 10]` — Prune old captures
- `npx tsx bin/analysor.ts view [archive] [--open]` — Embedded web server & visual UI

---

## 🎨 Design & Code Quality Rules
1. **Zero-Hex Rule**: Never hardcode raw hex colors in React components or CSS outside `src/index.css`. Always use Tailwind semantic classes (`bg-surface`, `text-accent`, `bg-ok/15`, etc.). Verify with `npm run check:theme`.
2. **Single Responsibility Principle (SRP)**: Keep UI components concise (< 250 LOC). Pure business logic belongs in `src/lib/`.
3. **Type Safety**: Verify TypeScript across both browser and Node targets:
   ```bash
   npx tsc -p tsconfig.cli.json --noEmit && npx tsc -p tsconfig.app.json --noEmit
   ```

## Agent skills

### Issue tracker

Issues live in GitHub Issues for AhmedNAgy25/analysor. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`CONTEXT.md` + `docs/adr/`). See `docs/agents/domain.md`.
