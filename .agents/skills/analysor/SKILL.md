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
  "topN": 5
}
```
`topN` is 1–50 (default 10). Dev noise (HMR, WebSockets, source maps, loopback requests on another port that the app did not make) is filtered by default; pass `"excludeNoise": false` to include it.

Returns:
- **`topRoiTargets`**: ranked requests with a composite **ROI Score (0–100)** (duration outlier, payload bloat, TTFB stalls, compression gaps, duplicates), a `category`, potential savings, a per-request `recommendation`, and an `entryIndex` for `inspect_request`.
- **`quickWins`**: natural-language remediation recommendations.
- **`cumulativeSavingsMs` / `cumulativeSavingsPercent`**, plus `totalPageDurationMs` and `medianDurationMs`.

### Via CLI:
```bash
npx tsx bin/analysor.ts roi <archive-path-or-id> --top 5 [--include-noise] [--json]
```

---

## 2. Core CLI Commands Reference

All commands run purely locally with zero external network dependencies. Archives are stored per working directory in `<cwd>/.analysor/archives/`, so run commands (and start the MCP server) in the folder whose store you want. Errors print one `Error: <message>` line and exit 1 (set `DEBUG=analysor` for a stack trace). Boolean flags (`--json`, `--include-noise`, `--open`) never consume the next argument, and `--key=value` is accepted.

| Command | Usage | Description |
|:---|:---|:---|
| **`roi`** | `npx tsx bin/analysor.ts roi <archive> [--top 5] [--include-noise] [--json]` | Hunt top latency and bandwidth bottlenecks |
| **`summary`** | `npx tsx bin/analysor.ts summary <archive> [--include-noise] [--json]` | Total, average, median and max latency, transfer size, status and domain breakdown (p90/p95/p99 are only in the MCP `get_archive_summary`) |
| **`scan`** | `npx tsx bin/analysor.ts scan <archive> [--json]` | Audit headers, cookies, query params, and body for leaked credentials |
| **`diff`** | `npx tsx bin/analysor.ts diff <base> <target> [--include-noise] [--json]` | Regression analysis: requests matched by method + URL (cache-buster params ignored); reports added, removed and changed (status change, ≥100 ms and ≥25% time, or ≥512 B and ≥10% size) |
| **`list`** | `npx tsx bin/analysor.ts list [--tag <name>] [--json]` | List all stored captures in `.analysor/archives/` |
| **`import`** | `npx tsx bin/analysor.ts import <file> [--tag <tag>]` | Copy and index a capture into local project storage. Accepts `.har`, `.json` (Chrome extension export), `.har.gz`, or a `.zip` with exactly one `.har` |
| **`delete`** | `npx tsx bin/analysor.ts delete <archive-id>` | Delete capture and update storage catalog |
| **`tag`** | `npx tsx bin/analysor.ts tag <archive-id> <tags...>` | Add labels (`--remove <tag>` also removes one) |
| **`untag`** | `npx tsx bin/analysor.ts untag <archive-id> <tags...>` | Remove the listed labels |
| **`convert`** | `npx tsx bin/analysor.ts convert <input.json> [output.har] [--json]` | Convert a Chrome extension JSON capture to standard HAR 1.2 |
| **`prune`** | `npx tsx bin/analysor.ts prune [--keep 10] [--json]` | Clean up old captures |
| **`view`** | `npx tsx bin/analysor.ts view [archive-id \| file] [--port 5176] [--open]` | Launch embedded server with the archive pre-loaded (a file path is imported once); the browser opens only with `--open`. Falls back to port+1 if busy |

---

## 3. Core MCP Tools Reference

When running within an MCP client, the following 11 tools are available:

1. `list_archives`: List stored captures with metadata and tags.
2. `get_archive_summary`: Key performance metrics, timing percentiles (median, p90, p95, p99), and status breakouts.
3. `get_roi_analysis`: Prioritized high-yield optimization targets with quick wins.
4. `query_requests`: Search/filter requests by status, method, domain, resource type, duration, size, and body query.
5. `inspect_request`: Deep inspection of headers, query parameters, cookies, timings, and body payload.
6. `analyze_waterfall`: 0–100 health score, four pillar scores, and an issue list (TTFB, DNS, TLS, uncompressed). Not a critical-path analysis.
7. `compare_archives`: Diff two captures (matched by method + URL, cache-busters ignored) with added/removed/changed requests and latency/byte deltas.
8. `security_scan`: Detect leaked API keys, tokens, basic auth, and passwords in headers, cookies, query params, request payloads and response bodies. Findings are distinct values, rated by `severity` and sorted most harmful first.
9. `import_archive`: Add an external capture (`.har`, extension `.json`, `.har.gz`, single-capture `.zip`) to managed project storage.
10. `manage_storage`: Delete, tag, or prune archives.
11. `open_in_ui`: Start the Web GUI in the background and open the browser with the archive (id or file path) pre-loaded; returns the URL immediately.

---

## 4. Workflow

Drill down instead of dumping whole archives into context:

1. `list_archives` (or pass a file path as `archive` directly).
2. `get_archive_summary` or `get_roi_analysis` for the overview and top targets.
3. `query_requests` to filter and page through requests (each result has an `index`).
4. `inspect_request` with that `index` (or the `entryIndex` from ROI results) for headers, timings and bodies.

Then `security_scan` for leaks, or `compare_archives` for before/after.

## 5. Limits

- Accepted inputs: `.har`, `.json` (Chrome extension export), `.har.gz`/`.gz`, and a `.zip` containing exactly one `.har`.
- `query_requests`: `limit` 1–200 (default 30), `offset` >= 0. `list_archives`: `limit` 1–200 (default 50). `get_roi_analysis`: `topN` 1–50. `inspect_request`: `entryIndex` integer >= 0, `bodyOffset` >= 0, `bodyLimit` 1–50,000 (default 10,000). `open_in_ui`: `port` 1024–65535. Out-of-range values return a validation error.
- `inspect_request` truncates request and response bodies to the first 10,000 characters (`truncated: true`). Read the rest with `bodyOffset` and `bodyLimit`; the result then gives `fullLength`.
- Dev noise is filtered by default in the summary, ROI, waterfall and `query_requests` tools (`excludeNoise: false` / `--include-noise` to disable). A local frontend's own API on another port is kept. `compare_archives` does not filter noise.
- Errors are `CODE: message`, e.g. `ARCHIVE_NOT_FOUND`, `ENTRY_NOT_FOUND`, `PORT_IN_USE`.
