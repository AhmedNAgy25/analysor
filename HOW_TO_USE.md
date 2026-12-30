# Analysor — Complete User & Developer Guide

**Analysor** is a high-performance, 100% offline-first analysis suite for HTTP Archive (`.har`) files. It enables frontend engineers, backend developers, QA testers, security auditors, and AI coding assistants to inspect network traffic, diagnose latency bottlenecks, audit exposed credentials, and benchmark releases without uploading sensitive data to any third-party server.

---

## Table of Contents

1. [Architecture & Core Concepts](#1-architecture--core-concepts)
2. [Prerequisites & Installation](#2-prerequisites--installation)
3. [Interactive Web Application](#3-interactive-web-application)
   - [Loading Captures & File Formats](#loading-captures--file-formats)
   - [Session Persistence (IndexedDB)](#session-persistence-indexeddb)
   - [Summary View & Headline Metrics](#summary-view--headline-metrics)
   - [Advanced Requests Table & Filtering](#advanced-requests-table--filtering)
   - [Deep Entry Inspector & Code Snippets](#deep-entry-inspector--code-snippets)
   - [Waterfall Timeline & Phase Analysis](#waterfall-timeline--phase-analysis)
   - [Side-by-Side Diff Engine](#side-by-side-diff-engine)
   - [ROI Optimization Hunter](#roi-optimization-hunter)
   - [Security Audit & Credential Redaction](#security-audit--credential-redaction)
   - [Keyboard Navigation & Command Palette](#keyboard-navigation--command-palette)
4. [Standalone CLI (`analysor`)](#4-standalone-cli-analysor)
   - [Command Reference](#command-reference)
   - [CI/CD Integration & Automation](#cicd-integration--automation)
5. [AI Agent Integration (Model Context Protocol / MCP)](#5-ai-agent-integration-model-context-protocol--mcp)
   - [Client Configurations (Anti-Gravity, OpenCode, Claude)](#client-configurations)
   - [Tool Catalog & Example Agent Queries](#tool-catalog--example-agent-queries)
6. [Chrome Extension (Manifest V3)](#6-chrome-extension-manifest-v3)
   - [Installation](#extension-installation)
   - [Toolbar Recording vs DevTools Panel](#toolbar-recording-vs-devtools-panel)
   - [Direct Capture Workflow](#direct-capture-workflow)
7. [Best Practices & Troubleshooting](#7-best-practices--troubleshooting)

---

## 1. Architecture & Core Concepts

Analysor is engineered around four core workflows:

```
┌────────────────────────────────────────────────────────────────────────┐
│                               ANALYSOR                                 │
├───────────────────┬───────────────────┬───────────────────┬────────────┤
│   1. Web GUI      │   2. Standalone   │    3. AI Agent    │ 4. Chrome  │
│  (React 19/Vite)  │     CLI Tool      │    (MCP Server)   │ Extension  │
│                   │                   │                   │            │
│ • Summary metrics │ • import, list    │ • 11 stdio tools  │ • 1-Click  │
│ • Requests table  │ • summary, roi    │ • Zero context    │   toolbar  │
│ • Waterfall view  │ • diff, scan      │   token bloat     │ • DevTools │
│ • Side-by-side    │ • view (launch)   │ • Works with      │   panel    │
│ • Secret redaction│ • --json for CI   │   Claude/AGY/etc. │ • Full HAR │
└─────────┬─────────┴─────────┬─────────┴─────────┬─────────┴─────┬──────┘
          │                   │                   │               │
          ▼                   ▼                   ▼               ▼
┌───────────────────┬────────────────────────────────────────────────────┐
│ Browser IndexedDB │  Local Storage: .analysor/archives/               │
│ (Zero re-upload)  │  (Shared CLI & MCP Repository)                     │
└───────────────────┴────────────────────────────────────────────────────┘
```

The CLI and MCP server keep archives in `.analysor/archives/` (with an `index.json`) under the **current working directory**, so each project folder has its own store.

### Key Principles
- **100% Offline-First & Zero Leaks:** All parsing and computation happen locally inside your browser or Node environment. No telemetry, no external API calls, and no cloud uploads.
- **Non-Blocking Parsing:** HAR file parsing is handled in a background Web Worker (`src/features/ingest/lib/parseWorker.ts`), ensuring 100MB+ archives with tens of thousands of requests never freeze the UI.
- **Zero-Hex Design System:** Strict HSL-based CSS variable tokens (`var(--color-*)`) supporting seamless Dark and Light themes.

---

## 2. Prerequisites & Installation

### Prerequisites
- **Node.js**: v20.0.0 or higher recommended.
- **Package Manager**: `npm` (v10+) or `pnpm`.

### Install from npm
```bash
npm install -g analysor     # or prefix any command with npx: npx analysor summary capture.har
analysor view --open        # web UI at http://localhost:5176
```
This gives you `analysor` (CLI and `analysor view` web UI) and `analysor-mcp` (MCP server, same as `analysor mcp`).

### Install from source
```bash
# Clone the repository
git clone https://github.com/AhmedNAgy25/analysor.git
cd analysor

# Install dependencies
npm install

# Start the development server
npm run dev
```

The Web UI will be accessible at `http://localhost:5176`.

---

## 3. Interactive Web Application

### Loading Captures & File Formats
You can import captures through multiple channels:
1. **Drag & Drop:** Drop one or more `.har`, `.json`, `.har.gz` / `.gz`, or `.zip` files directly into the browser window. `.json` covers both HAR saved as JSON and the Chrome extension's Analysor JSON export; every `.har` inside a `.zip` is loaded. Unsupported files in a mixed drop are skipped with a notice.
2. **Browse Files:** Click the **Upload** button in the header or the main drop zone.
3. **Try with Sample Data:** On a fresh screen, click **"Try with sample data"** to load a pre-bundled HAR capture instantly for testing.
4. **Multi-Capture Tabs:** When multiple files are loaded, they appear as tabs in the top header. You can switch between active captures, close captures individually (`×`), or compare any two captures.

### Session Persistence (IndexedDB)
Analysor includes automatic client-side storage persistence:
- When a HAR archive is imported, it is saved into your browser's local `indexedDB` (`har_visualizer_db`).
- Refreshing the page (`F5`), switching tabs, or navigating away **preserves all loaded files, selected tabs, and metrics**.
- To reset local storage, click **"Clear all"** in the top header.

### Deep Links
- The view is part of the URL hash: `#/summary`, `#/requests`, `#/waterfall`, `#/diff`. A tab named in the hash wins over the tab saved from your last visit; with no hash, the last-used tab is restored.
- `?archive=<id>#/requests` (the form `analysor view` prints) opens that stored archive on that tab without re-uploading or duplicating it.

---

### Summary View & Headline Metrics
The **Summary** view (`1` on keyboard) gives an executive overview of your network traffic:
- **Headline Metrics:** Total request count, transferred bytes, total time, average latency, max latency (with the median), and failed requests (with the succeeded count). A 2xx response that ended in a network error (e.g. `net::ERR_ABORTED`) counts as failed, not succeeded.
- **Status Breakout:** Pie/bar distribution of HTTP 2xx, 3xx, 4xx, and 5xx responses.
- **Domain Breakdown:** Bandwidth and request counts grouped by domain (distinguishing first-party vs third-party assets).
- **Resource Types:** Categorization of XHR/Fetch, Scripts, Stylesheets, Images, Fonts, and HTML documents.
- **Latency Outliers:** Instant lists of the **Slowest Requests**, **Largest Payloads**, and **Failed Requests**.

---

### Advanced Requests Table & Filtering
The **Requests** view (`2` on keyboard) features a high-performance virtualized table powered by `@tanstack/react-virtual`:
- **Quick Preset Pills:** 
  - `All`: All captured traffic.
  - `Errors`: HTTP 4xx, 5xx, or network aborts.
  - `Slow (>1s)`: Requests taking more than 1000ms.
  - `Large (>500KB)`: Bandwidth-heavy assets.
  - `XHR/Fetch`: Pure dynamic API requests.
  - `JS/CSS`: Code bundle traffic.
  - `Images`: Media files.
- **Search Query (`/`):** Full-text search across URLs, query parameters, request headers, and response content.
- **Column Customization:** Toggle visibility and sort by Status, Method, Domain, URL, Duration, or Transfer Size.
- **Protocol Filter:** Restrict the table to `http` or `https` requests.
- **Data Export:** Export current or filtered requests directly to **CSV** or **JSON** using the export buttons in the toolbar. **Export Filtered HAR (N)** writes exactly the N rows that match the current filter.

---

### Deep Entry Inspector & Code Snippets
Clicking any request row opens the **Deep Entry Inspector** side panel:
- **Overview & Timings:** Visual horizontal bar detailing exact phases:
  - `Blocked` (queueing/stalled)
  - `DNS` (domain lookup)
  - `Connect` (TCP handshake)
  - `SSL` (TLS negotiation)
  - `Send` (uploading request)
  - `Wait / TTFB` (Time to First Byte, server processing)
  - `Receive` (downloading response payload)
- **Headers Tab:** All Request and Response headers with 1-click copy.
- **Payload Tab:** Form data or raw JSON POST bodies sent to the server.
- **Response Viewer:**
  - **Formatted JSON Tree**: Collapsible, syntax-colored JSON navigator.
  - **Raw Text**: Unformatted raw response string.
  - **Pretty HTML**: Sanitized markup preview.
  - **Image Preview**: Visual renderer for PNG, JPEG, SVG, WEBP, and GIF images.
- **Cookies & Query Parameters:** Decoded key-value pairs.
- **Code Snippet Generator:** Copy the request as:
  - `cURL` command (including all headers, cookies, and POST body)
  - `fetch()` JavaScript snippet
  - `Python requests` snippet

---

### Waterfall Timeline & Phase Analysis
The **Waterfall** view (`3` on keyboard) displays a chronological timeline of all requests:
- Understand concurrency, request chaining, and connection reuse.
- **Zoom & Pan:** Use the zoom controls (`+`, `−`, `Fit`) and hold `Shift` + scroll to move along the timeline.
- **Hover Inspection:** Hover over any segment to see exact millisecond timings for DNS, TLS, TTFB, and download.

---

### Side-by-Side Diff Engine
The **Diff** view (`4` on keyboard) lets you benchmark two captures against each other:
1. Load two HAR files into Analysor (e.g. `v1-baseline.har` and `v2-optimized.har`).
2. Set one as the **Active** capture and click **`+VS`** on the second file tab to mark it as the **Comparison** capture.
3. Switch to the **Diff** tab to see:
   - **Headline Delta:** Difference in total requests, transferred bytes, and average latency.
   - **Added Endpoints:** New network requests in the target capture.
   - **Removed Endpoints:** Requests eliminated in the target capture.
   - **Changed Endpoints:** Regressions or improvements in latency and payload size for matching URLs.

Requests are paired by method + URL with cache-buster query parameters ignored (`_rsc`, `_`, `_t`, `_ts`, `cb`, `cachebust`, `cachebuster`, `cache_buster`, `nocache`, `rnd`, `rand`, `timestamp`), so a Next.js `?_rsc=...` call still matches across releases. A matched pair counts as changed only if its status differs, its time moves by at least 100 ms **and** 25%, or its size moves by at least 512 B **and** 10%.

---

### ROI Optimization Hunter
Analysor automatically analyzes network traces to locate the highest return-on-investment optimizations:
- **Outlier Detection:** Scores each request against the capture's median duration, with extra weight for stalls of 5 s, 10 s and 20 s or more (e.g. a 22-second database query).
- **Compression Gaps:** Flags uncompressed text, JSON, XML or SVG responses of 10 KB or more missing `gzip`/`br`/`zstd`/`deflate`.
- **Duplicate Requests:** Flags the same method and URL requested more than once in the capture.
- **Quick Wins Panel:** Displays estimated bandwidth savings and millisecond gains if suggested fixes are implemented.

---

### Security Audit & Credential Redaction
HTTP Archives often accidentally capture production credentials, session cookies, and authentication headers.
- **Automatic Detection:** Upon importing any HAR, Analysor scans for:
  - `Authorization: Bearer <token>`
  - `Authorization: Basic <base64>`
  - Cookies (every request or response cookie that is not already redacted is reported)
  - Leaked API keys (`sk_live_*`, `sk-*`, `AKIA*`, `AIza*`, `ghp_*`, `xox*`) and JWTs
  - Password fields in JSON POST payloads.
  - Response bodies that hand back credentials (e.g. a login returning `access_token`, `refresh_token`, `id_token`, `api_key`, `client_secret`, `password`, `private_key`, or a known key/JWT value). Base64-encoded bodies are not scanned.
- **Warning Banner:** If secrets are found, an alert banner appears with a **"Sanitize & Redact Now"** button.
- **1-Click Redaction:** Masks detected credentials with `[REDACTED]`. Choose **Redact In-Place (Session)**, **Redact In-Place & Download File**, or **Download Sanitized Copy Only**. Redaction covers headers, cookies, query strings, request bodies, and response bodies, including known secret values found anywhere (AWS `AKIA...`, GitHub `ghp_`/`gho_`/`github_pat_`, OpenAI `sk-`, Stripe `sk_live_`, Google `AIza...`, Slack `xox*`, JWTs). Ordinary fields such as `author` or `keywords` are left alone. Redaction is a Web UI feature; the CLI has no sanitize command.

---

### Keyboard Navigation & Command Palette

| Key | Action |
| --- | --- |
| <kbd>Cmd</kbd> + <kbd>K</kbd> / <kbd>Ctrl</kbd> + <kbd>K</kbd> | Open Command Palette |
| <kbd>?</kbd> | Open Keyboard Shortcuts Modal |
| <kbd>/</kbd> | Focus Search Input |
| <kbd>1</kbd> | Switch to **Summary** View |
| <kbd>2</kbd> | Switch to **Requests** View |
| <kbd>3</kbd> | Switch to **Waterfall** View |
| <kbd>4</kbd> | Switch to **Diff** View |
| <kbd>j</kbd> / <kbd>↓</kbd> | Next request in table |
| <kbd>k</kbd> / <kbd>↑</kbd> | Previous request in table |
| <kbd>Enter</kbd> | Open details of selected request |
| <kbd>Esc</kbd> | Close drawer / modal / clear selection |
| <kbd>t</kbd> | Toggle theme (System → Light → Dark) |

---

## 4. Standalone CLI (`analysor`)

The Analysor CLI allows you to inspect, compare, and audit HAR files directly in your terminal or automate performance gates in CI/CD pipelines.

### Running the CLI
Installed from npm, run `analysor <command> [options]` (or `npx analysor <command>`). From a source clone, use the npm script or `tsx`:
```bash
# Using npm
npm run analysor -- <command> [options]

# Or using tsx directly
npx tsx bin/analysor.ts <command> [options]

# Full command list
npx tsx bin/analysor.ts help
```

Wherever a command takes an `<archive>`, you can pass a stored archive ID or a file path. Accepted files: `.har`, `.json` (including the extension's Analysor JSON export), `.har.gz` / `.gz`, and a `.zip` holding exactly one `.har` (a ZIP with several captures is refused with a message naming them). The format is detected from the file's bytes.

`--json`, `--include-noise` (alias `--raw`), `--open`, and `--no-open` never take a value, so `analysor summary --json <id>` works. The `--key=value` form is also accepted (e.g. `--port=5191`).

Errors print a single `Error: <message>` line and exit with code 1. Set `DEBUG=analysor` to also print the stack trace.

### Command Reference

#### 1. `import` — Save an archive to the local repository
```bash
npm run analysor -- import path/to/capture.har --tag baseline
```
Saves the archive into `.analysor/archives/` under the current working directory, with metadata indexed in `.analysor/archives/index.json`. Pass `--json` to print the stored metadata.

#### 2. `list` — List stored archives
```bash
npm run analysor -- list
npm run analysor -- list --tag production --json
```

#### 3. `summary` — Inspect headline metrics in terminal
```bash
npm run analysor -- summary capture.har
# Or by stored archive ID:
npm run analysor -- summary 2026-09-05-auth-flow
```
Pass `--json` to output machine-readable metrics for scripts. Dev noise (HMR, WebSockets, source maps, loopback traffic on another port that your app did not make) is filtered by default; pass `--include-noise` to keep it. The CLI summary shows average, median, and max latency; timing percentiles (p90/p95/p99) are only returned by the MCP `get_archive_summary` tool.

#### 4. `roi` — Find highest-impact bottlenecks
```bash
npm run analysor -- roi capture.har --top 5
```
Outputs ranked bottlenecks with estimated time and bandwidth savings. Also accepts `--include-noise` and `--json`.

#### 5. `diff` — Benchmark two captures
```bash
npm run analysor -- diff v1-baseline.har v2-optimized.har
```
Reports added, removed, and regressed endpoints with latency and size deltas. Requests are matched by method + URL with cache-buster parameters ignored, using the same change thresholds as the Web UI's [Diff view](#side-by-side-diff-engine). Also accepts `--include-noise` and `--json`.

#### 6. `scan` — Security audit for leaked credentials
```bash
npm run analysor -- scan capture.har
npm run analysor -- scan capture.har --fail-on high
```
Scans headers, cookies, query strings, request bodies, and response bodies for Bearer tokens, passwords, and secret keys. Pass `--json` for the full findings list.

By default, a completed scan exits with code `0` even when it finds secrets. Use `--fail-on high` to exit with code `2` for high-severity findings, `--fail-on medium` for medium or high findings, or `--fail-on low` for any finding. If nothing meets the threshold, the exit code is `0`. The flag leaves the report unchanged, including with `--json`. Invalid arguments and scan errors exit with code `1`.

#### 7. `view` — Launch the Web GUI with an archive pre-loaded
```bash
npm run analysor -- view capture.har --port 5176 --open
```
Starts the Analysor web server and prints a URL for the archive. Notes:
- Works from any folder: the UI is served from the package's own `dist/` (built automatically on first run), while archives come from the current folder's `.analysor/archives/`.
- Passing a file path imports it first so the URL can load it; the same file name and size is imported only once.
- The browser opens only with `--open` (never when `CI` or `HEADLESS` is set).
- Default port is 5176; if it is busy, the next port is used.

#### 8. `tag` / `untag` — Manage archive tags
```bash
npm run analysor -- tag 2026-09-05-auth-flow baseline release-1
npm run analysor -- untag 2026-09-05-auth-flow baseline
npm run analysor -- tag 2026-09-05-auth-flow --remove release-1
```

#### 9. `delete` / `prune` — Clean up storage
```bash
npm run analysor -- delete 2026-09-05-auth-flow
npm run analysor -- prune --keep 10
```
`delete` (alias `rm`) fails with exit code 1 if no archive has that ID. `prune` keeps the N most recent archives (default 10) and accepts `--json`.

#### 10. `convert` — Extension JSON to HAR
```bash
npm run analysor -- convert analysor-capture.analysor.json capture.har
```
Converts the Chrome extension's Analysor JSON export to a standard HAR 1.2 file. The output path is optional; pass `--json` for machine-readable output.

#### 11. `mcp` — Start the MCP server
```bash
npm run analysor -- mcp
```
Starts the same stdio MCP server as `bin/mcp.ts` (see [section 5](#5-ai-agent-integration-model-context-protocol--mcp)).

---

### CI/CD Integration & Automation

You can incorporate Analysor into GitHub Actions or GitLab CI to catch performance regressions and credential leaks automatically:

```yaml
# Example: .github/workflows/perf-audit.yml
name: Network Archive Audit

on: [pull_request]

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Audit for Leaked Credentials
        # Fail the job on any finding.
        run: npx -y analysor scan captures/release.har --fail-on low

      - name: Check ROI Bottlenecks
        run: npx -y analysor roi captures/release.har --top 5
```

---

## 5. AI Agent Integration (Model Context Protocol / MCP)

Analysor features a built-in **stdio Model Context Protocol (MCP)** server (`bin/mcp.ts`). This allows local AI coding assistants to analyze network archives without overwhelming their token context with megabytes of raw JSON.

### Client Configurations

#### Anti-Gravity (AGY)
Add to `~/.gemini/config/mcp_config.json`. Replace `/path/to/analysor` with the absolute path to your local checkout:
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

#### OpenCode
Add to `.opencode/opencode.json`:
```json
{
  "$schema": "https://opencode.ai/schema.json",
  "mcp": {
    "analysor": {
      "type": "local",
      "command": ["npx", "tsx", "bin/mcp.ts"],
      "environment": { "NODE_ENV": "development" },
      "enabled": true
    }
  }
}
```

#### Claude Code
This repository ships a project-level `.mcp.json`:
```json
{
  "mcpServers": {
    "analysor": {
      "command": "npx",
      "args": ["tsx", "bin/mcp.ts"],
      "env": { "NODE_ENV": "development" }
    }
  }
}
```

#### Claude Desktop
Add to `claude_desktop_config.json`:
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

### Tool Catalog & Example Agent Queries

Analysor equips AI assistants with 11 specialized tools:

| Tool | Purpose |
| --- | --- |
| `list_archives` | List captured HAR archives stored in `.analysor/archives/` (`limit` 1-200, default 50). |
| `get_archive_summary` | Summary metrics, timing median/p90/p95/p99, domain and status breakouts. |
| `get_roi_analysis` | Identifies 80/20 optimization targets and duration outliers (`topN` 1-50, default 10). |
| `query_requests` | Search/filter requests by status, method, domain, type, or query (`limit` 1-200, default 30; `offset` >= 0). |
| `inspect_request` | Complete request/response headers, cookies, timings, and truncated bodies (`entryIndex` >= 0). |
| `analyze_waterfall` | Four-pillar health score (server speed, latency profile, transfer efficiency, reliability) and an issue list (slow TTFB, DNS, TLS, uncompressed responses). |
| `compare_archives` | Side-by-side diff between baseline and current captures. |
| `security_scan` | Scans for exposed API keys, bearer tokens, passwords, and session cookies; merges repeats and lists the most harmful first. |
| `import_archive` | Imports a `.har`, `.json`, `.har.gz`/`.gz`, or single-capture `.zip` into local storage for indexing. |
| `manage_storage` | Prune (`keepCount` >= 0), delete, or tag archives in `.analysor/archives/`. Deleting an unknown ID returns `ARCHIVE_NOT_FOUND`. |
| `open_in_ui` | Starts the Web GUI in the background (`port` 1024-65535, default 5176) and returns the URL; a file path is imported first. Returns `PORT_IN_USE` if the port is busy. |

Out-of-range arguments return a validation error, and tool errors come back as `CODE: message`.

#### Example Prompts for Your AI
- *"What is causing the slow load time in our checkout flow archive `checkout-2026`?"*
- *"Check if any API tokens or credentials leaked in `auth-capture.har` before I commit it."*
- *"Compare `release-v1` with `release-v2` and tell me which API endpoints regressed in latency."*
- *"Find all failed requests in `order-flow.har` and show me their response headers."*

---

## 6. Chrome Extension (Manifest V3)

The Analysor Chrome Extension captures full, authenticated network traffic from your browser tabs.

### Extension Installation
1. Open Google Chrome (or Chromium-based browser: Edge, Brave, Arc).
2. Go to `chrome://extensions/`.
3. Toggle on **Developer mode** in the upper-right corner.
4. Click **Load unpacked** and choose the `extension/` folder in your local checkout (replace `/path/to/analysor` with its actual path):
   ```
   /path/to/analysor/extension
   ```
5. The **Analysor** icon will appear in your browser toolbar.

### Toolbar Recording vs DevTools Panel
- **Toolbar Popup Mode (1-Click Capture):**
  1. Click the Analysor icon on any tab.
  2. Click **▶ Start Recording**.
  3. Perform your user actions on the page.
  4. Click **■ Stop & Save HAR**.
  5. The file is saved directly to your `Downloads` directory as `analysor-capture-YYYY-MM-DD-HH-MM-SS.har`.
- **DevTools Panel Mode:**
  1. Open Chrome DevTools (`F12`).
  2. Select the **Analysor** tab.
  3. Click **Record**, interact with the page, and click **Export HAR**.

---

## 7. Best Practices & Troubleshooting

### Best Practices for Capturing Clean HAR Files
1. **Preserve Log:** Always ensure "Preserve log" is checked in browser DevTools to capture multi-page redirects and OAuth flows.
2. **Disable Cache:** Check "Disable cache" during performance benchmarking to measure real first-visit latency.
3. **Audit Before Sharing:** Always run `analysor scan` or click **"Sanitize & Redact Now"** in the Web UI before sending a HAR file to an external team or public forum.

### Troubleshooting

- **Large HAR Files (>100MB):**
  Analysor's Web Worker handles large JSON parsing off the main thread. However, very large archives may take a few seconds to parse. If your browser runs out of memory, consider filtering out media or streaming assets during capture.
- **Port Conflicts (`EADDRINUSE`):**
  `analysor view` falls back to the next port automatically if 5176 is busy, or choose one with `analysor view --port 5177`. The dev server port (`npm run dev`) is set in `package.json` and `vite.config.ts`.
- **Debugging CLI errors:**
  Run the command again with `DEBUG=analysor` to print the stack trace behind a one-line `Error:` message.
- **Corrupted or truncated files:**
  A cut-off or damaged capture is reported as `"<file>" is not a valid HAR file: the JSON is incomplete or corrupted (...)`. Re-export it from the browser.
- **Theme Issues:**
  Analysor strictly enforces zero hardcoded hex codes. If colors appear un-themed, verify that `index.css` is loaded and that your browser supports CSS custom properties.
