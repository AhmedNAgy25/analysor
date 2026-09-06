# Analysor MCP Server Setup & AI Agent Integration

Analysor exposes a Model Context Protocol (MCP) server over **stdio**, allowing local AI coding assistants (Anti-Gravity, OpenCode, Cursor, Claude Desktop, Windsurf, Zed) to query, filter, summarize, compare, and audit HTTP archives with zero token waste.

---

## Quick Start

Test the server locally:
```bash
npx tsx bin/mcp.ts
```
The server will initialize on `stdio` and wait for JSON-RPC 2.0 messages.

---

## 1. Anti-Gravity (AGY) Configuration

Analysor is configured for Anti-Gravity both at the **workspace level** and at the **global level**:

### Workspace Level (Pre-configured in repository)
- **Plugin Manifest**: [`.agents/plugins/analysor/plugin.json`](file:///home/ahmed/analysor/.agents/plugins/analysor/plugin.json)
- **Plugin MCP Config**: [`.agents/plugins/analysor/mcp_config.json`](file:///home/ahmed/analysor/.agents/plugins/analysor/mcp_config.json)
- **Dedicated Skill**: [`.agents/skills/analysor/SKILL.md`](file:///home/ahmed/analysor/.agents/skills/analysor/SKILL.md)
- **Agent Rules**: [`AGENTS.md`](file:///home/ahmed/analysor/AGENTS.md)

When you open this repository in Anti-Gravity, the `analysor` plugin, skill, and MCP server are **automatically discovered and mounted**.

### Global Level (`~/.gemini/config/mcp_config.json`)
For availability across any workspace on this machine, the server is registered in your user config:
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "/home/ahmed/analysor/bin/mcp.ts"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  }
}
```

---

## 2. OpenCode Configuration

Add to your project's `.opencode/opencode.json` (already created in this repository):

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

## 3. Cursor Configuration

Add to `.cursor/mcp.json` in your project root (already created in this repository):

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

## 4. Claude Desktop & Future Providers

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
| `list_archives` | `tag?`, `limit?` | Lists all recorded archives stored in `.analysor/archives/` |
| `get_archive_summary` | `archive` | High-level metrics: request counts, bytes, percentiles (p50/p90/p99), domain and status breakouts |
| `get_roi_analysis` | `archive`, `topN?` | **ROI Mode**: Ranks requests by impact score (0–100) based on duration outliers, TTFB stalls, and payload bloat |
| `query_requests` | `archive`, `status?`, `method?`, `domain?`, `type?`, `minDurationMs?`, `searchQuery?`, `errorsOnly?` | Filters network requests with pagination to conserve LLM context tokens |
| `inspect_request` | `archive`, `entryIndex` | Deep inspection: headers, cookies, query parameters, timing phases, and formatted request/response bodies |
| `analyze_waterfall` | `archive` | Identifies critical-path bottlenecks, TTFB stalls, slow DNS/TLS, and uncompressed assets |
| `compare_archives` | `baseArchive`, `targetArchive` | Compares two captures and reports added/removed endpoints and latency regressions |
| `security_scan` | `archive` | Scans for exposed API keys, Bearer tokens, cookies, and sensitive query tokens |
| `import_archive` | `filePath`, `tags?` | Imports an external `.har` file into project storage |
| `manage_storage` | `action`, `archiveId?`, `tags?`, `keepCount?` | Deletes, tags, or prunes archived captures |
| `open_in_ui` | `archive?`, `port?` | Launches the interactive Analysor Web GUI in the browser |
