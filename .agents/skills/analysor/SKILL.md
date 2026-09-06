---
name: analysor
description: >-
  Inspect, audit, summarize, diff, and diagnose HTTP network archives (.har) using Analysor CLI and MCP tools.
  Use when analyzing web network performance, hunting high-impact latency and payload bottlenecks via ROI Mode, detecting secret and token leaks, or comparing before/after deployment network captures.
---

# Analysor — Network Intelligence & Diagnostics Skill

Analysor provides deep offline analysis of HTTP Archive (`.har`) files through a dedicated CLI (`bin/analysor.ts`), an MCP server (`bin/mcp.ts`), and an interactive Web GUI (`analysor view`).

---

## 1. High-ROI Bottleneck Hunting (ROI Mode)

Instead of investigating dozens of fast requests, focus engineering effort on the highest-yield network bottlenecks.

### Via MCP:
Call `get_roi_analysis`:
```json
{
  "archive": "sample-hars/nezuko-system.vercel.app-base.har",
  "top": 5
}
```
Returns:
- **Composite ROI Score (0–100)** factoring duration outlier weight, payload bloat, TTFB stalls, and redundant duplicate calls.
- **Identified Issues**: Flags uncompressed text, TTFB stall, duplicate endpoints, and error statuses.
- **Natural Language Quick Wins**: Actionable remediation recommendations.

### Via CLI:
```bash
npx tsx bin/analysor.ts roi <archive-path-or-id> --top 5 [--json]
```

---

## 2. Core CLI Commands Reference

All commands run purely locally with zero external network dependencies:

| Command | Usage | Description |
|:---|:---|:---|
| **`roi`** | `npx tsx bin/analysor.ts roi <archive> [--top 5] [--json]` | Hunt top latency and bandwidth bottlenecks |
| **`summary`** | `npx tsx bin/analysor.ts summary <archive> [--json]` | Compute p50/p90/p95/p99 latency, transfer size, status breakdown |
| **`scan`** | `npx tsx bin/analysor.ts scan <archive> [--json]` | Audit headers, cookies, query params, and body for leaked credentials |
| **`diff`** | `npx tsx bin/analysor.ts diff <base.har> <target.har> [--json]` | Side-by-side regression analysis comparing latency and transfer deltas |
| **`list`** | `npx tsx bin/analysor.ts list [--tag <name>] [--json]` | List all stored captures in `.analysor/archives/` |
| **`import`** | `npx tsx bin/analysor.ts import <file.har> [--tag <tag>]` | Copy and index an archive into local project storage |
| **`delete`** | `npx tsx bin/analysor.ts delete <archive-id>` | Delete capture and update storage catalog |
| **`tag`** | `npx tsx bin/analysor.ts tag <archive-id> <tags...>` | Add or remove (`--remove <tag>`) labels |
| **`prune`** | `npx tsx bin/analysor.ts prune [--keep 10] [--json]` | Clean up old captures |
| **`view`** | `npx tsx bin/analysor.ts view [archive] [--port 5176] [--open]` | Launch embedded server and open browser GUI pre-loaded |

---

## 3. Core MCP Tools Reference

When running within an MCP client, the following 11 tools are available:

1. `list_archives`: List stored captures with metadata and tags.
2. `get_archive_summary`: Key performance metrics, percentile distributions, and status breakouts.
3. `get_roi_analysis`: Prioritized high-yield optimization targets with quick wins.
4. `query_requests`: Search/filter requests by status, method, domain, resource type, duration, size, and body query.
5. `inspect_request`: Deep inspection of headers, query parameters, cookies, timings, and body payload.
6. `analyze_waterfall`: Critical-path waterfall analysis and performance score.
7. `compare_archives`: Diff two captures with positive/negative latency and byte deltas.
8. `security_scan`: Detect leaked API keys, tokens, basic auth, and passwords.
9. `import_archive`: Add external `.har` to managed project storage.
10. `manage_storage`: Delete, tag, or prune archives.
11. `open_in_ui`: Launch the interactive Web GUI with the archive pre-loaded.
