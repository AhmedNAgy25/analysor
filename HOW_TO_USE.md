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
   - [Client Configurations (Cursor, Anti-Gravity, OpenCode, Claude)](#client-configurations)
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
│ • Secret redaction│ • --json for CI   │   Cursor/AGY/etc. │ • Full HAR │
└─────────┬─────────┴─────────┬─────────┴─────────┬─────────┴─────┬──────┘
          │                   │                   │               │
          ▼                   ▼                   ▼               ▼
┌───────────────────┬────────────────────────────────────────────────────┐
│ Browser IndexedDB │  Local Storage: .analysor/archives/               │
│ (Zero re-upload)  │  (Shared CLI & MCP Repository)                     │
└───────────────────┴────────────────────────────────────────────────────┘
```

### Key Principles
- **100% Offline-First & Zero Leaks:** All parsing and computation happen locally inside your browser or Node environment. No telemetry, no external API calls, and no cloud uploads.
- **Non-Blocking Parsing:** HAR file parsing is handled in a background Web Worker (`src/lib/parseWorker.ts`), ensuring 100MB+ archives with tens of thousands of requests never freeze the UI.
- **Zero-Hex Design System:** Strict HSL-based CSS variable tokens (`var(--color-*)`) supporting seamless Dark and Light themes.

---

## 2. Prerequisites & Installation

### Prerequisites
- **Node.js**: v20.0.0 or higher recommended.
- **Package Manager**: `npm` (v10+) or `pnpm`.

### Installation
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
1. **Drag & Drop:** Drop one or more `.har` or compressed `.har.gz` files directly into the browser window.
2. **Browse Files:** Click the **Upload** button in the header or the main drop zone.
3. **Try with Sample Data:** On a fresh screen, click **"Try with sample data"** to load a pre-bundled HAR capture instantly for testing.
4. **Multi-Capture Tabs:** When multiple files are loaded, they appear as tabs in the top header. You can switch between active captures, close captures individually (`×`), or compare any two captures.

### Session Persistence (IndexedDB)
Analysor includes automatic client-side storage persistence:
- When a HAR archive is imported, it is saved into your browser's local `indexedDB` (`har_visualizer_db`).
- Refreshing the page (`F5`), switching tabs, or navigating away **preserves all loaded files, selected tabs, and metrics**.
- To reset local storage, click **"Clear all"** in the top header.

---

### Summary View & Headline Metrics
The **Summary** view (`1` on keyboard) gives an executive overview of your network traffic:
- **Headline Metrics:** Total request count, total transferred bytes, uncompressed transfer size, average duration, median duration, 95th percentile (P95), and max latency.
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
- **Data Export:** Export current or filtered requests directly to **CSV** or **JSON** using the export buttons in the toolbar.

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
- **Zoom & Pan:** Use the zoom controls (`+`, `-`, `Reset`) or hold `Shift` + scroll to inspect tight microsecond spikes.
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

---

### ROI Optimization Hunter
Analysor automatically analyzes network traces to locate the highest return-on-investment optimizations:
- **Outlier Detection:** Highlights backend stalls where TTFB exceeds 3 standard deviations (e.g. 22-second database query stalls).
- **Compression Gaps:** Flags uncompressed text, JSON, or SVG responses missing `gzip`/`brotli`.
- **Duplicate Requests:** Flags identical GET queries fired repeatedly within a short window.
- **Quick Wins Panel:** Displays estimated bandwidth savings and millisecond gains if suggested fixes are implemented.

---

### Security Audit & Credential Redaction
HTTP Archives often accidentally capture production credentials, session cookies, and authentication headers.
- **Automatic Detection:** Upon importing any HAR, Analysor scans for:
  - `Authorization: Bearer <token>`
  - `Authorization: Basic <base64>`
  - Sensitive Cookies (`sessionid`, `connect.sid`, `jwt`, `token`, `remember_me`)
  - Leaked API keys (`sk-live-*`, `AKIA*`, `AIza*`)
  - Password fields in JSON POST payloads.
- **Warning Banner:** If secrets are found, an alert banner appears with a **"Sanitize & Redact Now"** button.
- **1-Click Redaction:** Masks detected credentials with `[REDACTED]` and allows you to download a sanitized HAR file safe for sharing with third parties.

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
Run via npm script or directly with `tsx`:
```bash
# Using npm
npm run analysor -- <command> [options]

# Or using tsx directly
npx tsx bin/analysor.ts <command> [options]
```

### Command Reference

#### 1. `import` — Save an archive to the local repository
```bash
npm run analysor -- import path/to/capture.har --tag baseline
```
Saves the archive into `.analysor/archives/` with metadata indexed in `.analysor/archives/index.json`.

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
Pass `--json` to output machine-readable metrics for scripts.

#### 4. `roi` — Find highest-impact bottlenecks
```bash
npm run analysor -- roi capture.har --top 5
```
Outputs ranked bottlenecks with estimated time and bandwidth savings.

#### 5. `diff` — Benchmark two captures
```bash
npm run analysor -- diff v1-baseline.har v2-optimized.har
```
Reports added, removed, and regressed endpoints with latency and size deltas.

#### 6. `scan` — Security audit for leaked credentials
```bash
npm run analysor -- scan capture.har
```
Scans for Bearer tokens, passwords, cookies, and secret keys. Exits with a non-zero code if critical credentials are leaked.

#### 7. `view` — Launch the Web GUI with an archive pre-loaded
```bash
npm run analysor -- view capture.har --port 5176 --open
```
Builds and starts the Analysor web server and opens your browser directly to the specified archive.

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

      - name: Install dependencies
        run: npm ci

      - name: Audit for Leaked Credentials
        run: npx tsx bin/analysor.ts scan tests/fixtures/test.har

      - name: Check ROI Bottlenecks
        run: npx tsx bin/analysor.ts roi tests/fixtures/test.har --top 5
```

---

## 5. AI Agent Integration (Model Context Protocol / MCP)

Analysor features a built-in **stdio Model Context Protocol (MCP)** server (`bin/mcp.ts`). This allows local AI coding assistants to analyze network archives without overwhelming their token context with megabytes of raw JSON.

### Client Configurations

#### Anti-Gravity (AGY)
Add to `~/.gemini/config/mcp_config.json`:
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

#### Cursor
Add to `.cursor/mcp.json`:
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
| `list_archives` | List captured HAR archives stored in `.analysor/archives/`. |
| `get_archive_summary` | Summary metrics, percentiles (p50/p90/p99), domain and status breakouts. |
| `get_roi_analysis` | Identifies 80/20 optimization targets and duration outliers. |
| `query_requests` | Search/filter requests by status, method, domain, type, or query. |
| `inspect_request` | Complete request/response headers, cookies, timings, and truncated bodies. |
| `analyze_waterfall` | Detects render-blocking resources and long TTFB waterfall chains. |
| `compare_archives` | Side-by-side diff between baseline and current captures. |
| `security_scan` | Scans for exposed API keys, bearer tokens, and session cookies. |
| `import_archive` | Imports a `.har` file into local storage for indexing. |
| `manage_storage` | Prune, delete, or tag archives in `.analysor/archives/`. |
| `open_in_ui` | Launches the interactive Web GUI with an archive pre-loaded. |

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
4. Click **Load unpacked** and choose the `extension/` folder in this repository:
   ```
   /home/ahmed/analysor/extension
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
  If port 5176 is occupied, run `analysor view --port 5177` or specify a custom port in `vite.config.ts`.
- **Theme Issues:**
  Analysor strictly enforces zero hardcoded hex codes. If colors appear un-themed, verify that `index.css` is loaded and that your browser supports CSS custom properties.
