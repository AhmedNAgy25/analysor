# Analysor — Architectural, Functional & Usability Gaps Analysis

> **Analysis Date:** September 2026 · Reviewed 2026-10-31 (status lines added per gap; original descriptions kept as written)  
> **Target System:** Analysor (Web GUI, Standalone CLI, MCP Server, Chrome Extension)  
> **Repository:** `/home/ahmed/analysor`

---

## 1. Executive Summary

Analysor demonstrates exceptional speed, privacy-first offline architecture, high-performance virtualized rendering, and modern AI agent tool integration. However, as the software scales to handle complex production diagnostics, enterprise security audits, and automated developer workflows, several architectural, functional, and developer experience gaps emerge across its four delivery pillars:

| Pillar | Architectural Health | Key Deficiency |
|---|:---:|---|
| **Web GUI** | **B+** | No multi-page HAR navigation (page filter only), no regex search. *(WebSocket frames and filtered HAR export are now fixed.)* |
| **CLI (`analysor`)** | **B** | No CLI redaction/export, no stdin pipe, no query/inspect. *(`delete`, `tag`, `prune` are now fixed.)* |
| **MCP Server** | **A-** | Response body 10k hard truncation without pagination/JSONPath; missing sanitized export tool. |
| **Chrome Extension** | **B-** | Manifest V3 service worker idle lifecycle risks; no 1-click sync to local Web GUI. |
| **Design & A11y** | **C+** | Root `role="application"` harms a11y; `smoke-a11y.cjs` is a stub; stale theme documentation. |

---

## 2. Functional & Feature Gaps (Web Application)

### Gap F-01: Multi-Page HAR Navigation & Boundary Grouping
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. A page filter (`pageRef`) appears in the Requests filter bar when `har.pages.length > 1` (`src/features/requests/components/filter/SelectFilters.tsx`) and `query_requests` accepts `pageRef`. Still open: no header `PageSelector` and no page boundary markers in the Waterfall.
* **Description:** The official HAR 1.2 specification supports multi-page captures via the `log.pages` array with timing milestones (`onContentLoad`, `onLoad`).
* **Current State:** Analysor flattens all `log.entries` into a single global array. If a user loads a HAR recorded across multiple page navigations or multi-step checkout flows, all network entries are mixed together.
* **Impact:** Users cannot isolate requests for a single step (e.g. "Step 1: Login" vs "Step 2: Payment") or measure per-page Core Web Vitals / page load timings.
* **Recommended Fix:** Introduce a `PageSelector` dropdown in the header or filter bar when `har.pages.length > 1`, and render page boundary markers in the Waterfall timeline.

### Gap F-02: WebSocket & Server-Sent Events (SSE) Inspection
* **Status (reviewed 2026-10-31):** ✅ Fixed. WebSocket frame tab with frame table and viewer: `src/features/detail/components/tabs/WebSocketTab.tsx`, `WebSocketFrameTable.tsx`, `WebSocketFrameViewer.tsx`, `src/features/detail/lib/websocket.ts`. SSE-specific inspection is not verified.
* **Description:** Modern single-page applications heavily rely on WebSockets and streaming endpoints. Browsers record WebSocket frame messages in `_webSocketMessages`.
* **Current State:** Analysor displays the initial WebSocket `101 Switching Protocols` handshake, but completely discards or ignores frame traffic, payloads, and timestamps.
* **Impact:** Real-time chat, streaming LLM outputs (SSE), and financial market data feeds cannot be inspected or debugged.
* **Recommended Fix:** Add a "Messages / Frames" tab to the Deep Entry Inspector when `resourceType === 'websocket'` or when `_webSocketMessages` is present.

### Gap F-03: Exporting Filtered Subsets as a New `.har`
* **Status (reviewed 2026-10-31):** ✅ Fixed. "Export Filtered HAR (N)" in `src/features/requests/components/FilterBar.tsx` calls `exportFilteredHar()` (`src/features/ingest/lib/export.ts`) with the filtered rows.
* **Description:** Developers often filter a large 50MB archive down to 5 failed or slow API calls and want to share *only* those 5 entries with a backend team.
* **Current State:** The Web UI only allows exporting filtered requests to CSV or JSON. The HAR export option only exports the full archive or the sanitized full archive.
* **Impact:** Users must manually edit raw JSON files to extract subsets without leaking other network requests.
* **Recommended Fix:** Add an **"Export Filtered HAR"** button in the Requests view toolbar that outputs a compliant HAR 1.2 JSON containing only active filter matches.

### Gap F-04: Advanced Query Capabilities (Regex, Negation, Fuzzy Matching)
* **Status (reviewed 2026-10-31):** Still open. `src/shared/lib/filter.ts` and the filter bar have no regex toggle or `status:` / negation tokens.
* **Description:** The search input in `FilterBar.tsx` performs simple case-insensitive substring matching against URL, headers, and body.
* **Current State:** No support for regular expressions (e.g. `/api\/v[12]\/orders/`), field-scoped negation (e.g. `-status:200` or `!domain:google.com`), or boolean combinations.
* **Impact:** In archives containing 15,000+ entries, finding specific edge-case requests requires complex mental filtering.
* **Recommended Fix:** Add a regex toggle button (`.*`) and support basic search tokens (e.g. `status:>=500`, `-domain:cdn.example.com`).

### Gap F-05: Missing Waterfall Legend & TTFB Phase Sorting
* **Status (reviewed 2026-10-31):** Still open. `src/features/waterfall/components/WaterfallView.tsx` has no legend and only sorts by `startedAt`.
* **Description:** In `WaterfallView.tsx`, bars are rendered with distinct colors for Blocked, DNS, Connect, SSL, Send, Wait (TTFB), and Receive.
* **Current State:** There is no visual legend or key explaining what each color represents unless the user hovers over individual bars. Furthermore, the waterfall can only be sorted chronologically by start time.
* **Impact:** First-time users are confused by timing bar color transitions and cannot sort waterfall entries by longest TTFB stall.
* **Recommended Fix:** Add a sticky color-coded legend at the top of the Waterfall view and allow sorting by phase duration.

### Gap F-06: Query String Sensitivity in Diff Engine
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `diffMatchKey()` in `src/features/compare/lib/diff.ts` strips a fixed cache-buster list (`VOLATILE_PARAMS`: `_rsc`, `_`, `_t`, `_ts`, `cb`, `cachebust`, `cachebuster`, `cache_buster`, `nocache`, `rnd`, `rand`, `timestamp`). Still open: other dynamic params (nonces, OAuth signatures, arbitrary timestamp names) still prevent pairing, and there is no user-facing "ignore query params / match by pathname" toggle.
* **Description:** In `src/features/compare/lib/diff.ts` (originally `diffHars.ts`), requests between Archive A and Archive B are matched using a composite key of `method + url`.
* **Current State:** If an API endpoint contains dynamic cache-busters, timestamps, nonces, or OAuth signatures in query params (e.g. `/api/data?t=1690000001` vs `/api/data?t=1690000002`), the diff engine fails to pair them.
* **Impact:** Endpoints appear as false "Added" and "Removed" pairs rather than a single "Changed" endpoint with latency delta.
* **Recommended Fix:** Add an optional "Ignore dynamic query params / match by pathname" toggle in Diff settings.

### Gap F-07: In-App IndexedDB Quota & Cache Pruning
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `StorageManagerModal` with `StorageQuotaBar` shows usage versus quota and offers a prune action (`src/features/ingest/components/`); prune keeps the most recent 10 (`keepCount: 10`). Still open: no age-based (7 days) prune and no per-user retention setting.
* **Description:** `storage.ts` persists every loaded archive into browser `indexedDB`.
* **Current State:** There is no UI indicator showing how much browser storage is consumed, nor a way to prune older cached archives without clearing the entire database.
* **Impact:** Over time, loading multiple 100MB captures can consume gigabytes of browser disk space or hit browser storage quotas.
* **Recommended Fix:** Add a Storage Management modal showing total storage used with 1-click pruning of captures older than 7 days.

---

## 3. Standalone CLI Gaps (`analysor`)

### Gap C-01: Storage Administration Subcommands Missing from CLI Router
* **Status (reviewed 2026-10-31):** ✅ Fixed. `delete`/`rm`, `tag`, `untag`, `prune` are routed in `src/adapters/cli/index.ts` (commands in `src/adapters/cli/commands/`) and listed in `help.ts`.
* **Description:** Functions for storage maintenance (`deleteArchive`, `tagArchive`, `pruneArchives`) are fully implemented in `src/adapters/cli/storage.ts` and exposed via MCP.
* **Current State:** In `src/adapters/cli/index.ts`, there are no CLI subcommands mapped for `delete`, `rm`, `tag`, or `prune`.
* **Impact:** Terminal users cannot delete or prune captures from `.analysor/archives/` without using manual `rm` on the filesystem.
* **Recommended Fix:** Wire `delete`, `tag`, and `prune` commands into `src/adapters/cli/index.ts` and document them in `analysor help`.

### Gap C-02: No CLI Sanitization & Redaction Command
* **Status (reviewed 2026-10-31):** Still open. No `sanitize` CLI command exists (`src/adapters/cli/commands/` has none); redaction is available only in the Web UI.
* **Description:** `analysor scan` accurately identifies credentials and exits with error codes if secrets are present.
* **Current State:** Unlike the Web GUI (which provides 1-click redaction), the CLI has no command to output a sanitized HAR file (e.g. `analysor sanitize <input> --output <sanitized.har>`).
* **Impact:** Automated CI/CD pipelines cannot automatically scrub captured HAR files before publishing build artifacts.
* **Recommended Fix:** Add `analysor sanitize <file> [--output <dest>]` to the CLI suite.

### Gap C-03: Lack of Stdin / Pipeline Ingestion
* **Status (reviewed 2026-10-31):** Still open. No stdin / `-` argument handling anywhere in `src/adapters/cli` (archive arguments are ids or file paths).
* **Description:** In UNIX environments, piping commands is standard practice (e.g. `curl ... | analysor summary -`).
* **Current State:** `analysor` commands strictly require a file path on disk.
* **Impact:** Developers cannot pipe HAR streams directly from automated test runners or curl commands without writing intermediate temporary files.
* **Recommended Fix:** Support `-` as a file argument in `import`, `summary`, and `scan` to read raw JSON from `process.stdin`.

### Gap C-04: Lack of CLI Request Querying & Payload Inspection
* **Status (reviewed 2026-10-31):** Still open. The CLI has no `query` or `inspect` command; only the MCP tools do.
* **Description:** The MCP server provides `query_requests` and `inspect_request`, but the CLI only offers `summary` and `roi`.
* **Current State:** A developer wanting to inspect headers or response bodies of a specific request from the terminal has to launch the Web GUI (`analysor view`) or run an MCP query.
* **Impact:** Breaks fast terminal workflows when debugging specific HTTP status codes.
* **Recommended Fix:** Introduce `analysor query <archive> [--status 500] [--url <filter>]` and `analysor inspect <archive> <index>`.

---

## 4. AI Agent & MCP Server Gaps

### Gap M-01: Response Body Pagination & JSONPath Extraction
* **Status (reviewed 2026-10-31):** Still open. `inspect_request` (`src/adapters/mcp/tools/inspect.ts`) still truncates each body to 10,000 characters with a `truncated` flag and has no offset or JSONPath. (`query_requests` now has `limit`/`offset` for rows only.)
* **Description:** In `src/adapters/mcp/server.ts`, `inspect_request` truncates response and post data at 10,000 characters to prevent context window overflow.
* **Current State:** If a 50KB JSON response contains an error deep in the payload, the AI assistant cannot paginate or query specific fields (e.g. via JSONPath or jq syntax).
* **Impact:** The AI agent may fail to see the relevant error message and report an incomplete diagnosis.
* **Recommended Fix:** Add `offset` / `limit` parameters to `inspect_request` for bodies, or provide a `query_json_body` tool that evaluates JSONPath expressions against response payloads.

### Gap M-02: Missing `export_sanitized_archive` MCP Tool
* **Status (reviewed 2026-10-31):** Still open. No sanitized-export MCP tool is registered (`src/adapters/mcp/tools/` has none; `security_scan` only reports).
* **Description:** The README documentation mentions high-leverage tools including audit and sanitized export.
* **Current State:** In `src/adapters/mcp/server.ts`, `security_scan` reports leaked secrets, but there is no MCP tool to actually produce or save a sanitized archive to disk.
* **Impact:** An AI assistant can detect leaked secrets, but cannot assist the developer in redacting and saving the clean file.
* **Recommended Fix:** Implement `export_sanitized_archive` in `src/adapters/mcp/server.ts`.

### Gap M-03: `open_in_ui` Environment Fragility
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `open_in_ui` (`src/adapters/mcp/tools/ui.ts`) now imports a file path first, derives the CLI entry from an absolute path (`bin/analysor.ts` under the package root), passes `--open` (the CLI skips the browser when `CI` or `HEADLESS` is set, `commands/view.ts`), checks the port first and returns `PORT_IN_USE`. Still open: it still spawns `npx tsx <abs path>` detached with `stdio: 'ignore'` and `unref()`, so a failed launch is unobserved and the URL is returned immediately; no `DISPLAY` detection.
* **Description:** The `open_in_ui` MCP tool spawns `npx tsx bin/analysor.ts view`.
* **Current State:** If the user does not have a global internet connection, `npx` may hang or fail. Furthermore, in headless environments (remote dev containers, SSH sessions), spawning a browser can fail silently.
* **Impact:** In headless or remote container environments, calling `open_in_ui` may result in orphaned background processes.
* **Recommended Fix:** Add environment detection for `DISPLAY` / headless mode, and invoke local node binaries directly rather than wrapping in `npx`.

---

## 5. Chrome Extension Gaps (Manifest V3)

### Gap E-01: Service Worker Inactivity Timeout Risk
* **Status (reviewed 2026-10-31):** Still open. `extension/background.js` keeps recording state in memory; no keep-alive, alarms or offscreen document (`extension/manifest.json` permissions: debugger, activeTab, storage, downloads, tabs).
* **Description:** Manifest V3 background service workers automatically shut down after 30 seconds of inactivity or 5 minutes of continuous execution.
* **Current State:** If a user clicks "Start Recording" and pauses for 2 minutes before triggering the user journey, Chrome may terminate the background worker, resulting in a dropped or corrupted capture.
* **Impact:** Capturing long user flows or reproducing intermittent bugs over several minutes is unreliable.
* **Recommended Fix:** Implement a persistent keep-alive mechanism or utilize an offscreen document (`chrome.offscreen`) during active recording sessions.

### Gap E-02: Lack of 1-Click Sync to Local Analysor Web GUI
* **Status (reviewed 2026-10-31):** Still open. No "send to Analysor" action in `extension/`; captures are still downloaded. (The web app can load the extension's JSON export via drag and drop.)
* **Description:** The extension currently downloads HAR files to the user's local `Downloads` directory.
* **Current State:** To view the capture, the user must locate the file in their file manager, switch to the Analysor tab, and drag-and-drop it.
* **Impact:** Adds friction to rapid debugging loops.
* **Recommended Fix:** Add a **"Send to Analysor Web App"** button that sends the HAR payload directly to `http://localhost:5176/api/archives` or uses `window.postMessage` / local fetch.

### Gap E-03: Large Response Body Debugger Truncation
* **Status (reviewed 2026-10-31):** Still open. `Network.getResponseBody` failures are swallowed by an empty `catch` in `extension/background.js` (the recording loop continues), but no `bodyTruncated` marker or notice is recorded.
* **Description:** `chrome.debugger` API has hard memory thresholds when calling `Network.getResponseBody`.
* **Current State:** For multi-megabyte payloads (e.g. large file downloads, large JSON datasets), the extension can throw memory quota errors and fall back to empty response bodies.
* **Impact:** Incomplete captures for heavy data workflows.
* **Recommended Fix:** Gracefully catch body size errors, mark `bodyTruncated: true` with a clear notice, and avoid crashing the recording loop.

---

## 6. Design System, Usability & Accessibility Gaps

### Gap U-01: Accessibility Contract & Stub Smoke Test
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `tests/smoke-a11y.cjs` is no longer a stub: it checks for no `role="application"`, a skip link, landmarks and button names. Still open: `@axe-core/playwright` is not installed (not in `package.json`), so no axe scan.
* **Description:** In `tests/smoke-a11y.cjs`, the test contains:
  ```javascript
  console.log('Skipping axe audit in smoke test since @axe-core/playwright is not installed yet')
  console.log('A11y tests passed')
  ```
* **Current State:** Accessibility checks are completely bypassed in automated verification.
* **Impact:** Regressions in WCAG 2.1 AA compliance go unnoticed in CI.
* **Recommended Fix:** Install `@axe-core/playwright` and run automated axe scans on all main view panels.

### Gap U-02: Root `role="application"` Conflicts
* **Status (reviewed 2026-10-31):** ✅ Fixed. `src/App.tsx` no longer sets `role="application"`; `<main id="main-content">` is used and `smoke-a11y.cjs` asserts it.
* **Description:** `src/App.tsx:48` sets `role="application"` on the outer root `div`.
* **Current State:** In WAI-ARIA standards, `role="application"` instructs screen readers to disable their standard virtual reading cursor and pass all keystrokes directly to the page.
* **Impact:** Screen reader users (NVDA, JAWS, VoiceOver) cannot navigate headings, tables, and text easily unless every single element has custom arrow navigation.
* **Recommended Fix:** Remove `role="application"` from the root container and apply it strictly to interactive canvas/grid components (e.g. the Waterfall canvas).

### Gap U-03: Empty Live Announcements Region
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `announce()` exists (`src/shared/lib/announce.ts`) and `#announcements` is rendered in `src/App.tsx`, but nothing in `src/` calls `announce()` yet, so the region is still never populated. (`plans/06-engineering-remediation.md` lists this as fixed; the call sites were not found.)
* **Description:** `src/App.tsx:56` renders:
  ```tsx
  <div aria-live="polite" aria-atomic="true" className="sr-only" id="announcements"></div>
  ```
* **Current State:** No application actions or notifications dispatch text to `#announcements`.
* **Impact:** Screen readers do not announce file load completions, filter updates, or secret detections.
* **Recommended Fix:** Create an `announce(message: string)` utility that writes to this element during asynchronous events.

### Gap U-04: CSS Animation & Token Leakage
* **Status (reviewed 2026-10-31):** ⚠️ Partially done. `@keyframes fadeIn` / `.animate-fadeIn` now exist in `src/index.css`. Still open: six modals/overlays still use raw `bg-black/60` (`TourModal`, `SecurityAuditModal`, `CommandPalette`, `KeyboardShortcutsModal`, `DevToolsModal`, `StorageManagerModal`). Not a hex literal, so `check:theme` passes.
* **Description:** `src/App.tsx:66` uses `animate-fadeIn`, but `src/index.css` only defines `@keyframes slideInRight`. Furthermore, some modals (`CommandPalette.tsx`, `KeyboardShortcutsModal.tsx`) use `bg-black/60` raw colors rather than design tokens.
* **Current State:** Violates the Zero-Hex design constraint and results in abrupt modal appearances.
* **Impact:** Inconsistent visual polish and failure of theme consistency rules.
* **Recommended Fix:** Add `@keyframes fadeIn` to `index.css` and replace raw `black/60` with `var(--color-bg)` / `surface` backdrop tokens.

---

## 7. Testing & Quality Assurance Gaps

### Gap T-01: Unhandled IndexedDB in Node/Vitest Test Environment
* **Status (reviewed 2026-10-31):** Still open. `src/features/ingest/lib/storage.ts` still rejects with "IndexedDB is not supported" in Node, and vitest runs with `environment: 'node'` (`vite.config.ts`) with no `fake-indexeddb`.
* **Description:** Running `npm run test:unit` outputs:
  ```
  Storage save failed: Error: IndexedDB is not supported in this environment
  ```
* **Current State:** `storage.ts` assumes browser globals or logs warnings when run in Node/JSDOM.
* **Impact:** Stderr pollution during unit test runs and masking of real storage regression errors.
* **Recommended Fix:** Use `fake-indexeddb` in Vitest setup to properly test persistence logic in unit tests.

### Gap T-02: Playwright Smoke Tests Port Dependency
* **Status (reviewed 2026-10-31):** Still open. Smoke tests need a running server but now read `PORT` (default 5176); there is no `playwright.config` / `webServer` fixture, so run `npm run dev` or `analysor view` first.
* **Description:** Smoke tests (`tests/smoke-theme.cjs`, `tests/smoke-ux.cjs`) execute `await page.goto('http://localhost:5176')`.
* **Current State:** The test scripts assume the dev server is already running. If run in a fresh CI environment without `npm run dev` running in the background, tests crash with `ECONNREFUSED`.
* **Impact:** `npm run verify:all` cannot run autonomously in CI without external orchestrators.
* **Recommended Fix:** Use Playwright's `webServer` configuration in `playwright.config.ts` to automatically spin up Vite and teardown upon completion.

---

## 8. Prioritized Roadmap & Remediation Matrix

> Reviewed 2026-10-31: the table below is the original September ordering. Fixed since: C-01, U-02, F-03, F-02. Partly done: F-01, F-06, F-07, M-03, U-01, U-03, U-04. See each gap's status line.

| Priority | Gap ID | Feature Area | Effort | Impact |
|:---:|---|---|:---:|:---:|
| **P0** | **Gap C-01** | CLI: Wire `delete`, `tag`, `prune` subcommands | Low | High |
| **P0** | **Gap U-01** | A11y: Fix stub tests & install `@axe-core/playwright` | Low | High |
| **P0** | **Gap U-02** | A11y: Remove root `role="application"` | Low | High |
| **P1** | **Gap F-03** | UI: Export Filtered Subset as `.har` | Medium | High |
| **P1** | **Gap C-02** | CLI: Add `analysor sanitize` command | Medium | High |
| **P1** | **Gap M-01** | MCP: Body pagination & JSONPath extraction | Medium | High |
| **P1** | **Gap E-01** | Extension: Manifest V3 keep-alive fix | Medium | High |
| **P2** | **Gap F-01** | UI: Multi-Page HAR navigation | High | High |
| **P2** | **Gap F-05** | UI: Waterfall legend & phase sort | Low | Medium |
| **P2** | **Gap T-02** | Tests: Playwright autonomous webServer fixture | Low | High |
| **P3** | **Gap F-02** | UI: WebSocket & SSE frame inspection | High | Medium |
| **P3** | **Gap E-02** | Extension: 1-Click sync to local Analysor Web GUI | Medium | Medium |
