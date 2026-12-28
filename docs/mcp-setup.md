# Analysor MCP Server Setup & AI Agent Integration

Analysor exposes a Model Context Protocol (MCP) server over **stdio**, allowing local AI coding assistants (Anti-Gravity, OpenCode, Cursor, Claude Desktop, Windsurf, Zed) to query, filter, summarize, compare, and audit HTTP archives with zero token waste.

---

## Where archives are stored

Archives live **per working directory**, in `<cwd>/.analysor/archives/` (with an `index.json`). The MCP server uses the folder it is *started in*, so `list_archives`, `import_archive` and `open_in_ui` only see the store of that folder. Start the server in the folder whose captures you want (or pin it with `cd`, see the Claude Code global setup below). Tools that take an `archive` argument also accept a filesystem path directly, so a file does not have to be imported first.

Accepted capture formats: `.har`, `.json` (the Chrome extension's Analysor JSON export), `.har.gz` / `.gz`, and a `.zip` holding exactly one `.har` (a zip with several captures is refused).

---

## Quick Start

### From npm (any assistant, any machine)
No clone needed. Register this command with your assistant:
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["-y", "analysor", "mcp"]
    }
  }
}
```
For Claude Code: `claude mcp add analysor -- npx -y analysor mcp`. With a global install (`npm install -g analysor`), the command can be just `analysor-mcp`.

### From a source clone
```bash
npx tsx bin/mcp.ts
```
Either way, the server initializes on `stdio` and waits for JSON-RPC 2.0 messages. The per-assistant sections below use the source-clone path.

---

## 1. Anti-Gravity (AGY) Configuration

Analysor is configured for Anti-Gravity both at the **workspace level** and at the **global level**:

### Workspace Level (Pre-configured in repository)
- **Plugin Manifest**: [`.agents/plugins/analysor/plugin.json`](../.agents/plugins/analysor/plugin.json)
- **Plugin MCP Config**: [`.agents/plugins/analysor/mcp_config.json`](../.agents/plugins/analysor/mcp_config.json)
- **Dedicated Skill**: [`.agents/skills/analysor/SKILL.md`](../.agents/skills/analysor/SKILL.md)
- **Agent Rules**: [`AGENTS.md`](../AGENTS.md)

When you open this repository in Anti-Gravity, the `analysor` plugin, skill, and MCP server are **automatically discovered and mounted**.

### Global Level (`~/.gemini/config/mcp_config.json`)
For availability across any workspace on your machine, register the server in your user config. Replace `/path/to/analysor` with the absolute path to your local checkout:
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "/path/to/analysor/bin/mcp.ts"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  }
}
```

---

## 2. Claude Code Configuration

Analysor is configured for Claude Code at both the **workspace level** and the **global level**:

### Workspace Level (Pre-configured in repository)
- **Project MCP Config**: [`.mcp.json`](../.mcp.json)
- **Project Settings**: [`.claude/settings.json`](../.claude/settings.json) (pre-approves the `analysor` server via `enabledMcpjsonServers`)
- **Dedicated Skill**: `.claude/skills/analysor` → symlink to [`.agents/skills/analysor`](../.agents/skills/analysor/SKILL.md) (single source of truth)
- **Agent Rules**: [`CLAUDE.md`](../CLAUDE.md) imports [`AGENTS.md`](../AGENTS.md)

When you open this repository in Claude Code, the `analysor` MCP server and skill are **automatically discovered and mounted**.

### Global Level (user scope, shared archive store)
For availability across any project on this machine, register the server at user scope:
```bash
claude mcp add analysor --scope user -e NODE_ENV=development -- sh -c 'cd /ABSOLUTE/PATH/TO/analysor && exec node_modules/.bin/tsx bin/mcp.ts'
```
Archive storage resolves `.analysor/archives/` from the server's working directory. The `cd` pins it to the analysor repo, so every project shares **one archive store** instead of creating `.analysor/` in each project.

Verify with `claude mcp list` (should show `analysor … ✔ Connected`) or `/mcp` inside a session.

---

## 3. OpenCode Configuration

Add to your project's `.opencode/opencode.json`. This repository has one locally, but `.opencode/` is gitignored, so it is not part of a fresh clone; create it yourself:

```json
{
  "$schema": "https://opencode.ai/schema.json",
  "mcp": {
    "analysor": {
      "type": "local",
      "command": ["npx", "tsx", "bin/mcp.ts"],
      "environment": {
        "NODE_ENV": "development"
      },
      "enabled": true
    }
  }
}
```

---

## 4. Cursor Configuration

This repository does not ship a Cursor config. Create `.cursor/mcp.json` in your project root:

```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "bin/mcp.ts"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  }
}
```

After updating, restart Cursor or click "Refresh" under **Settings → Features → MCP**.

---

## 5. Claude Desktop & Future Providers

Because Analysor uses the universal **stdio transport**, any MCP-compliant client can connect:

### Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "/ABSOLUTE/PATH/TO/analysor/bin/mcp.ts"]
    }
  }
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "/ABSOLUTE/PATH/TO/analysor/bin/mcp.ts"]
    }
  }
}
```

---

## Available MCP Tools

| Tool | Parameters | Description |
|------|------------|-------------|
| `list_archives` | `tag?`, `limit?` (1–200, default 50) | Lists archives stored in the server's working-directory `.analysor/archives/` |
| `get_archive_summary` | `archive`, `excludeNoise?` | High-level metrics: request counts, bytes, timing (average, median, p90/p95/p99, max), status/method/domain/type breakouts, slowest/largest/failed requests |
| `get_roi_analysis` | `archive`, `topN?` (1–50, default 10), `excludeNoise?`, `weights?`, `thresholds?` | **ROI Mode**: Ranks requests by impact score (0–100) from duration outliers, TTFB stalls, payload bloat, compression gaps and duplicates; returns `topRoiTargets` (with `entryIndex`), `quickWins`, cumulative savings |
| `query_requests` | `archive`, `status?`, `method?`, `domain?`, `type?`, `minDurationMs?`, `minSizeBytes?`, `searchQuery?`, `errorsOnly?`, `pageRef?`, `excludeNoise?`, `limit?` (1–200, default 30), `offset?` | Filters requests with pagination to conserve LLM context tokens (no noise filtering) |
| `inspect_request` | `archive`, `entryIndex` (integer ≥ 0), `bodyOffset?` (integer ≥ 0, default 0), `bodyLimit?` (1–50,000, default 10,000) | Deep inspection: headers, cookies, query parameters, timing phases, request/response bodies. Each body is cut to 10,000 characters (`truncated: true` while more follows); `bodyOffset` and `bodyLimit` read a longer one in parts, and the result then gives `offset` and `fullLength` |
| `analyze_waterfall` | `archive`, `excludeNoise?` | 0–100 health score and grade, four pillar scores, and up to 30 issues (TTFB, slow DNS/TLS, uncompressed responses). No critical-path or render-blocking analysis |
| `compare_archives` | `baseArchive`, `targetArchive` | Matches requests by METHOD + URL (cache-buster params like `_rsc`, `_t`, `cb`, `nocache` ignored); reports added, removed and changed requests (status change, or ≥100 ms and ≥25% time shift, or ≥512 B and ≥10% size shift) |
| `security_scan` | `archive` | Scans request headers, cookies, query parameters, request payloads and response bodies for exposed secrets. Identical values are merged (`occurrences`), rated `high`/`medium`/`low` and listed most harmful first; preference cookies such as locale or theme are ignored |
| `import_archive` | `filePath`, `tags?` | Imports a `.har`, extension `.json`, `.har.gz`, or single-capture `.zip` into project storage |
| `manage_storage` | `action` (`delete`/`tag`/`prune`), `archiveId?`, `tags?`, `keepCount?` (integer ≥ 0) | Deletes, tags, or prunes archived captures; deleting an unknown id returns `ARCHIVE_NOT_FOUND` |
| `open_in_ui` | `archive?` (id or file path), `port?` (1024–65535, default 5176) | Imports a file path if given, starts the Web GUI in the background with `--open`, and returns the URL immediately; `PORT_IN_USE` if the port is busy |

Errors are returned as `CODE: message`. Out-of-range parameters return a validation error rather than crashing the server. By default the summary, ROI, waterfall and query tools filter dev noise (HMR, WebSockets, source maps, loopback requests on a different port than the main site, unless the app itself made them); pass `excludeNoise: false` to include everything.
