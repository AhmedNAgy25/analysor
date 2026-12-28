# Analysor — Agent Guidelines & Tooling Reference

Welcome to the **Analysor** repository. Analysor is a privacy-first, offline HTTP Archive (`.har`) intelligence platform with a Web GUI, a standalone CLI, an MCP server, and a Chrome Extension.

---

## 🛠️ Integrated Tooling for AI Agents

### 1. Model Context Protocol (MCP) Server
- **Server Entrypoint**: `bin/mcp.ts`
- **Transport**: stdio JSON-RPC 2.0
- **Configuration Files**:
  - **Antigravity**: `.agents/plugins/analysor/mcp_config.json` & `~/.gemini/config/mcp_config.json`
  - **OpenCode**: `.opencode/opencode.json`
  - **Claude Code**: `.mcp.json`, `.claude/settings.json`, `.claude/skills/analysor` → `.agents/skills/analysor`, `CLAUDE.md` → `@AGENTS.md`
- **11 Registered Tools**: `list_archives`, `get_archive_summary`, `get_roi_analysis`, `query_requests`, `inspect_request`, `analyze_waterfall`, `compare_archives`, `security_scan`, `import_archive`, `manage_storage`, `open_in_ui`.
- **Input bounds** (out-of-range values return a validation error): `query_requests` limit 1-200 (default 30), offset >= 0; `get_roi_analysis` topN 1-50 (default 10); `list_archives` limit 1-200 (default 50); `inspect_request` entryIndex >= 0, bodyOffset >= 0, bodyLimit 1-50000 (default 10000); `manage_storage` keepCount >= 0; `open_in_ui` port 1024-65535 (default 5176).
- **Errors** are returned as `CODE: message` (e.g. `ARCHIVE_NOT_FOUND`, `PORT_IN_USE`).

### 2. Standalone CLI (`analysor`)
Published to npm as `analysor` (`npm install -g analysor` gives `analysor` and `analysor-mcp`; the bins are esbuild bundles in `dist-node/`, built by `npm run build`). Inside this repo, use the `tsx` form below.

Execute directly in terminal via `npx tsx bin/analysor.ts <command>` (full list: `npx tsx bin/analysor.ts help`). Archives live in `.analysor/archives/` under the **current working directory**:
- `npx tsx bin/analysor.ts roi <archive> [--top 5] [--json]` — High-ROI bottleneck hunter
- `npx tsx bin/analysor.ts summary <archive> [--json]` — Headline metrics, status & domain breakouts (percentiles are MCP-only)
- `npx tsx bin/analysor.ts diff <base> <target> [--json]` — Regressions & deltas
- `npx tsx bin/analysor.ts scan <archive> [--json]` — Security token audit
- `npx tsx bin/analysor.ts list [--json]` — List local archives
- `npx tsx bin/analysor.ts import <file> [--tag <tag>]` — Store & index capture (`.har`, `.json`, `.har.gz`/`.gz`, or a `.zip` with exactly one `.har`)
- `npx tsx bin/analysor.ts delete <id>` — Delete capture
- `npx tsx bin/analysor.ts tag <id> <tags...>` — Add tags (`--remove <tag>` removes one)
- `npx tsx bin/analysor.ts untag <id> <tags...>` — Remove tags
- `npx tsx bin/analysor.ts prune [--keep 10]` — Prune old captures
- `npx tsx bin/analysor.ts convert <input> [output]` — Extension JSON → HAR 1.2
- `npx tsx bin/analysor.ts view [archive] [--open]` — Embedded web server & visual UI (browser opens only with `--open`)
- Errors print a single `Error: <message>` line and exit 1; set `DEBUG=analysor` for the stack trace.

---

## 🎨 Design & Code Quality Rules
1. **Zero-Hex Rule**: Never hardcode raw hex colors in React components or CSS outside `src/index.css`. Always use Tailwind semantic classes (`bg-surface`, `text-accent`, `bg-ok/15`, etc.). Verify with `npm run check:theme`.
2. **Single Responsibility Principle (SRP)**: Keep UI components concise (< 250 LOC). Pure business logic belongs in the owning feature's `lib/` folder (`src/features/<name>/lib/`), or `src/shared/lib/` when it is cross-cutting (see `docs/adr/0001-feature-based-architecture.md` and `docs/adr/0004-adapter-over-feature-lib.md`).
3. **Type Safety**: Verify TypeScript across both browser and Node targets:
   ```bash
   npx tsc -p tsconfig.cli.json --noEmit && npx tsc -p tsconfig.app.json --noEmit
   ```

## Branches & Releases
Work goes on a branch from `dev` and into `dev` by pull request, with a line under **Unreleased** in `CHANGELOG.md`. `master` holds released code only: merging a new `package.json` version into it publishes to npm (`.github/workflows/release.yml`). Never push, merge or tag `master` yourself. See `CONTRIBUTING.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for AhmedNAgy25/analysor. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`CONTEXT.md` + `docs/adr/`). See `docs/agents/domain.md`.
