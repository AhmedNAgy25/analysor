# Analysor — Production-Grade Agile User Stories Specification

> **Document Status:** Official Product Specification  
> **Product Name:** Analysor (HAR Analysis, Performance Profiling & Optimization Suite)  
> **Target Version:** v1.0.0  
> **Architectural Pillars:** React 19 Offline-First Web UI, Standalone Developer CLI, AI-Native MCP Server, Chrome DevTools Extension (Manifest V3)  
> **Repository Workspace:** `/home/ahmed/analysor`

---

## 1. Executive Overview & System Architecture Matrix

Analysor is a unified, offline-first network intelligence and HTTP Archive (HAR) analysis suite. It eliminates network debugging bottlenecks, security exposure, and AI context waste across modern engineering workflows. The system spans four primary operational interfaces powered by a shared core analysis engine:

```
                               ┌────────────────────────────────────────────────────────┐
                               │                 Analysor Core Engine                   │
                               │  (Pure TypeScript: Parser, Stats, ROI, Diff, Security) │
                               └───────────────────────┬────────────────────────────────┘
                                                       │
         ┌─────────────────────────┬───────────────────┴───────────────┬─────────────────────────┐
         ▼                         ▼                                   ▼                         ▼
┌──────────────────┐     ┌──────────────────┐                ┌──────────────────┐     ┌─────────────────────┐
│  React 19 Web UI │     │  Standalone CLI  │                │  AI-Native MCP   │     │   Chrome Extension  │
│  (Offline-First, │     │  (Terminal CI/CD │                │  (stdio Server,  │     │   (Manifest V3,     │
│   Tailwind 4,    │     │   Automation,    │                │   Zero-Token     │     │    CDP Debugger,    │
│   IndexedDB)     │     │   JSON Streams)  │                │   LLM Tools)     │     │    1-Click Capture) │
└──────────────────┘     └──────────────────┘                └──────────────────┘     └─────────────────────┘
```

### Primary Target Personas

| Persona ID | Role Title | Primary Objectives & Pain Points | Primary Surfaces |
| :--- | :--- | :--- | :--- |
| **P-PERF** | **Frontend Performance Engineer** | Eliminate Core Web Vitals regressions (LCP, INP, TTFB), isolate render-blocking assets, and identify uncompressed text payloads. | Web UI (Summary, Waterfall, ROI), Chrome Extension |
| **P-BACK** | **Backend API & Platform Developer** | Identify slow microservice endpoints, diagnose 20+ second database query stalls, inspect payload headers/cookies, and debug serialization failures. | Web UI (Detail Inspector), CLI (`roi`, `summary`), MCP Server |
| **P-SECOPS**| **DevSecOps & Security Auditor** | Prevent data leaks in public bug trackers by identifying Bearer tokens, API keys, and session cookies, redacting them before sharing HARs. | Web UI (Security Modal), CLI (`scan`), MCP (`security_scan`) |
| **P-QA** | **QA Automation & Reliability Engineer** | Validate staging vs. production network deltas, catch missing/added API calls in automated CI pipelines, and generate executive reports. | Web UI (Diff View, Executive HTML Report), CLI (`diff --json`) |
| **P-AI** | **AI Developer & LLM Engineer** | Enable autonomous agents (Cursor, Claude Desktop, Anti-Gravity, OpenCode) to diagnose performance bottlenecks without exhausting context window limits. | MCP Server (`bin/mcp.ts` via stdio), CLI |
| **P-FULL** | **Full-Stack Developer** | Reproduce customer-reported network bugs locally, capture authenticated sessions from localhost, and generate instant reproduction curl/fetch scripts. | Chrome Extension, Web UI, CLI (`view`) |

---

## 2. Product Epics & User Stories Directory

- **Epic 1: Web UI Exploration & Deep Request Inspection** (`US-WEB-01` – `US-WEB-06`)
- **Epic 2: Visual Waterfall & Critical Path Analysis** (`US-WAT-01` – `US-WAT-02`)
- **Epic 3: Side-by-Side Diff & Regression Engine** (`US-DIF-01` – `US-DIF-02`)
- **Epic 4: Automated ROI Optimization Hunter** (`US-ROI-01` – `US-ROI-03`)
- **Epic 5: Zero-Trust Security Audit & Redaction** (`US-SEC-01` – `US-SEC-02`)
- **Epic 6: Offline-First Zero-Reupload Persistence & Multi-Capture Session Management** (`US-OFF-01` – `US-OFF-02`)
- **Epic 7: Standalone Developer CLI Tooling (`analysor`)** (`US-CLI-01` – `US-CLI-04`)
- **Epic 8: AI-Native Model Context Protocol (MCP) Server** (`US-MCP-01` – `US-MCP-03`)
- **Epic 9: Chrome DevTools Extension (Manifest V3)** (`US-EXT-01` – `US-EXT-02`)

---

## Epic 1: Web UI Exploration & Deep Request Inspection

### US-WEB-01: High-Level KPI Summary & Dimensional Traffic Breakouts

- **Story ID:** `US-WEB-01`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **Frontend Performance Engineer**,  
  > I want **instant visibility into aggregate network KPIs (request counts, transferred bytes, latency percentiles, and categorical breakdowns)** upon loading an archive,  
  > so that **I can assess macro network health, spot anomaly distributions, and direct deeper triage without manual data crunching.**
- **Context & Business Rationale:**
  Analyzing raw HAR files typically requires cumbersome ad-hoc scripts or slow browser devtools that freeze on multi-megabyte captures. Engineers need immediate top-line metrics (p50/p90/p99 latency, HTTP status distributions, MIME type distributions, and domain breakdowns) to determine whether a page load regression is driven by third-party scripts, backend latency, or asset bloat.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Happy Path KPI Aggregation**
    ```gherkin
    Given the user opens the Analysor Web UI
    When the user uploads a valid HAR file containing 120 requests
    Then the Summary View displays Metric Cards showing Total Requests (120), Total Transferred Bytes (formatted in KB/MB), Average Latency, Median Latency, and Error Count
    And interactive Breakout sections are rendered for Status Codes (2xx, 3xx, 4xx, 5xx), HTTP Methods (GET, POST, etc.), Domains, and Resource Types
    And clicking any breakout row (e.g. status "4xx") automatically navigates to the Requests View pre-filtered by that criterion
    ```
  - **Scenario 2: Single-Click Deep Navigation via Breakout**
    ```gherkin
    Given the user is viewing the Domain Breakout on the Summary tab
    When the user clicks on a third-party domain "api.segment.io" with 14 requests
    Then the active tab immediately switches to "Requests"
    And the domain filter input is populated with "api.segment.io"
    And only the 14 matching requests are displayed in the virtualized table
    ```
  - **Scenario 3: Zero-Network or Empty Archive Edge Case**
    ```gherkin
    Given the user uploads a HAR file where "log.entries" is an empty array `[]`
    When the parsing engine normalizes the capture
    Then the Summary View displays an empty state banner stating "No network requests recorded in this archive"
    And all numerical KPI cards render 0 values without throwing NaN or division-by-zero runtime exceptions
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/summary/SummaryView.tsx`: Main summary orchestrator container
  - `src/components/pages/summary/MetricCards.tsx`: KPI card component
  - `src/components/pages/summary/Breakout.tsx`: Breakout bars with interactive jump-to-filter triggers
  - `src/lib/stats.ts`: Pure computation functions `computeStats()` calculating totals, percentiles, and distribution buckets
  - `src/store/slices/uiSlice.ts`: State actions `setTab()` and `jumpToFilter()`
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

### US-WEB-02: High-Speed Virtualized Request Table with Multi-Facet Filtering

- **Story ID:** `US-WEB-02`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Backend API Developer (`P-BACK`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want a **fully virtualized requests table with high-speed multi-facet filtering (URL, status code, method, domain, resource type, duration, errors)**,  
  > so that **I can seamlessly navigate thousands of requests with zero UI frame drops or DOM sluggishness.**
- **Context & Business Rationale:**
  Enterprise production sessions frequently capture 2,000+ network events including analytics pings, image sprites, polling calls, and telemetry. Standard browser DOMs freeze when rendering hundreds of table rows. Analysor utilizes `@tanstack/react-virtual` to maintain consistent 60fps rendering regardless of capture size while providing instant multi-facet slicing.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Virtualized Table Rendering at Scale**
    ```gherkin
    Given an imported HAR file containing 3,500 requests
    When the user opens the "Requests" view
    Then only the visible viewport rows (plus an overscan buffer of 10 items) are mounted in the DOM
    And scrolling from top to bottom retains 60fps without browser jank or memory leakage
    And row indexes, HTTP status badges, HTTP methods, domain, path, transfer size, and duration remain synchronized
    ```
  - **Scenario 2: Multi-Facet Filtering and Instant Slicing**
    ```gherkin
    Given the virtualized table is displaying 3,500 requests
    When the user enters "graphql" in the search input
    And selects "POST" from the method dropdown
    And toggles the "Errors Only" checkbox
    Then the table instantly updates to display only failed POST GraphQL requests
    And the table header displays the filtered count matching the criteria (e.g. "Showing 3 of 3,500 requests")
    ```
  - **Scenario 3: Column Customization & Width Resizing Persistence**
    ```gherkin
    Given the user wants to inspect TTFB instead of Initiator in the table
    When the user opens the Column Configuration popover
    And toggles the "TTFB" column visible and hides the "Protocol" column
    Then the grid layout recalculates via `buildGridTemplate()` without re-mounting the DOM
    And reloading or switching files persists the customized column configuration in local storage
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/requests/RequestsView.tsx`: Virtualized list container powered by `useVirtualizer`
  - `src/components/pages/requests/RequestsRow.tsx`: Individual row renderer supporting expand/collapse and cursor focus
  - `src/components/pages/requests/FilterBar.tsx`: Multi-facet filter controls (search, method, status, domain, type, errors)
  - `src/components/pages/requests/ColumnConfig.tsx`: Custom column selector modal/popover
  - `src/lib/stats.ts`: `filterEntries()` pure predicate filtering engine
  - `src/lib/columns.ts`: Dynamic CSS Grid column template generator
  - `src/store/slices/filterSlice.ts`: Zustand filter state management
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-WEB-03: Deep Entry Inspector with Extended Timings, Cache & Initiator Call Stacks

- **Story ID:** `US-WEB-03`
- **Persona:** Backend API Developer (`P-BACK`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **Full-Stack Developer**,  
  > I want to **deeply inspect individual request details, including phase-by-phase timings (DNS, Connect, SSL, Send, Wait/TTFB, Receive), request/response headers, cookies, query parameters, cache hit state, and JavaScript initiator stack traces**,  
  > so that **I can diagnose exact client-to-server bottlenecks and trace the exact line of frontend code that initiated a slow call.**
- **Context & Business Rationale:**
  When a request is slow or returns unexpected status codes, developers need root-cause clarity. Is the server stalling on a database query (`wait`), is the TLS handshake slow (`ssl`), is the browser queuing connections (`blocked`), or did a frontend component initiate a redundant call? Analysor surfaces comprehensive HAR 1.2 metadata in a structured, five-tab inspector.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Detailed Timing Breakdown Inspection**
    ```gherkin
    Given the user selects a slow API request in the Requests table
    When the Entry Detail Inspector opens on the "Overview" tab
    Then a segmented visual Timing Bar is displayed with exact millisecond values for Blocked, DNS, Connect, SSL, Send, Wait (TTFB), and Receive
    And connection metadata including Remote IP Address, HTTP Version (e.g. h2), Priority, and Connection ID are displayed
    ```
  - **Scenario 2: Inspecting JavaScript Initiator Call Stacks and Cache Data**
    ```gherkin
    Given a request initiated by client-side JavaScript
    When the user navigates to the "Cache / Initiator" tab
    Then the Initiator type (e.g., "script", "parser") and initiator URL are visible
    And if call frames exist, a structured stack trace showing function name, filename, line, and column number is displayed
    And cache hitCount before and after the request is clearly indicated
    ```
  - **Scenario 3: Handling Missing or Negative Timing Fields (-1 values)**
    ```gherkin
    Given a HAR generated by a proxy where SSL or DNS was not applicable and recorded as -1 ms
    When the entry is inspected in the timing bar
    Then non-applicable phases (-1) are omitted from the visual bar rather than rendered as negative dimensions
    And the total duration accurately reflects only non-negative elapsed phases without visual distortion
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/detail/EntryDetail.tsx`: Main detail modal and expandable drawer
  - `src/components/pages/detail/tabs/OverviewTab.tsx`: Headline metrics, IP, protocol, connection info
  - `src/components/pages/detail/tabs/RequestTab.tsx`: Request headers, query params, cookies, and raw post data
  - `src/components/pages/detail/tabs/ResponseTab.tsx`: Response headers, cookies, status line, transfer size
  - `src/components/pages/detail/tabs/CacheTab.tsx`: Initiator stack traces (`_initiator`) and cache metadata
  - `src/components/shared/TimingBar.tsx`: Segmented color-coded timing bar
  - `src/lib/har.ts`: `normalizeEntry()` parsing HAR entries into clean TypeScript interfaces
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-WEB-04: Multi-Format Body Viewer with Collapsible JSON Tree, Formatted HTML & Image Preview

- **Story ID:** `US-WEB-04`
- **Persona:** Backend API Developer (`P-BACK`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want a **context-aware response body viewer that auto-detects JSON (collapsible interactive tree), HTML (indented syntax-formatted preview), base64 images (inline visual renderer), and raw text**,  
  > so that **I can immediately inspect payload structure, verify GraphQL payloads, and check asset assets without external tools.**
- **Context & Business Rationale:**
  Reading raw JSON strings with escaped quotes or multi-megabyte minified HTML in standard text areas is inefficient and error-prone. Providing an intelligent multi-modal viewer with interactive tree collapse/expand, pretty-printing, and safety bounds prevents browser locking when viewing multi-megabyte payloads.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Interactive JSON Tree Visualization**
    ```gherkin
    Given an API response with `Content-Type: application/json` containing nested objects and arrays
    When the user clicks the "Body" tab in the Entry Detail Inspector
    Then the viewer defaults to "Auto" mode and renders a recursive collapsible `JsonTree`
    And keys, string values, numbers, and booleans are rendered with distinct syntax highlighting
    And clicking a node expands or collapses that sub-tree
    And switching to "Raw" mode displays the raw payload string
    ```
  - **Scenario 2: Inline Base64 Image Preview**
    ```gherkin
    Given an asset entry with MIME type `image/png` or `image/webp` encoded in base64
    When the user navigates to the "Body" tab
    Then an image tag renders the decoded image inline with dimensions and size metadata
    And no broken text characters or raw base64 gibberish is displayed by default
    ```
  - **Scenario 3: Payload Truncation Guard for Huge Responses (>2MB)**
    ```gherkin
    Given a large text or JSON payload exceeding 2,000,000 characters
    When the Body Viewer renders the content
    Then the viewer caps DOM nodes at the 2MB boundary
    And displays a warning notice: `... truncated (X.X MB total)`
    And the browser remains responsive without tab crashes
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/detail/BodyViewer.tsx`: Multi-format viewer coordinator with mode toggle (Auto / Raw)
  - `src/components/shared/JsonTree.tsx`: Recursive interactive JSON tree explorer
  - `src/lib/prettyHtml.ts`: Pure HTML indentation and formatting utility
  - `src/lib/mime.ts`: MIME-type detection and classification helper
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

### US-WEB-05: Multi-Language Code Snippet Generation (cURL, fetch, Python) & Filtered Export

- **Story ID:** `US-WEB-05`
- **Persona:** Backend API Developer (`P-BACK`), QA Automation Engineer (`P-QA`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want to **generate ready-to-execute cURL commands, browser fetch calls, and Python requests snippets for any entry, as well as export filtered slices to CSV, JSON, or new HAR files**,  
  > so that **I can immediately reproduce bugs in terminal/Postman or share isolated captures with colleagues.**
- **Context & Business Rationale:**
  Triaging API bugs requires reproduction. Manually copying URL, headers, and POST payloads into terminal cURL syntax is tedious and error-prone due to quoting and escaping. Instant 1-click generation of terminal and code snippets accelerates time-to-reproduce. Furthermore, exporting filtered subsets of HARs allows sharing just the problem calls without exposing unrelated traffic.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Generating Valid Escaped cURL Snippets**
    ```gherkin
    Given an entry with HTTP POST method, custom auth headers, and JSON request body containing quotes
    When the user clicks the "cURL" copy button in the entry header
    Then a properly escaped cURL command is copied to the system clipboard
    And the cURL command includes `-X POST`, each `-H` header, and `--data-raw` with internal quotes escaped
    And a confirmation toast "Copied to clipboard" appears
    ```
  - **Scenario 2: Exporting Filtered Subsets to CSV and JSON**
    ```gherkin
    Given the user has applied a filter matching 12 failed API requests
    When the user clicks "Export" in the Requests toolbar and selects "CSV"
    Then a file named `<original-name>.csv` is downloaded
    And the CSV file contains exactly 12 rows with columns: Index, Method, URL, Status, TransferSize, TimeMs, TTFBMs, MimeType
    ```
  - **Scenario 3: Exporting Sanitized / Filtered HAR Document**
    ```gherkin
    Given a filtered set of network entries
    When the user selects "Export Filtered HAR"
    Then a valid HAR 1.2 JSON document is assembled and downloaded
    And third-party HAR validators (e.g. har-validator, Google Admin Toolbox) successfully parse the exported file
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/snippets.ts`: Pure snippet generators `buildCurl()`, `buildFetchSnippet()`, and `buildPythonSnippet()`
  - `src/lib/export.ts`: File export handlers `exportFilteredHar()`, `exportJson()`, and `exportCsv()`
  - `src/components/pages/requests/RequestsToolbar.tsx`: Export menu UI triggers
  - `src/lib/toast.ts`: User feedback notifications
- **Priority & Complexity:** `P1` | **Story Points:** `2`

---

### US-WEB-06: Power-User Command Palette (`Cmd+K`) and Vim-Style Keyboard Navigation

- **Story ID:** `US-WEB-06`
- **Persona:** Full-Stack Developer (`P-FULL`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Power-User Developer**,  
  > I want a **universal Command Palette (`Cmd/Ctrl + K`) and Vim-style keyboard shortcuts (`j`/`k`, arrows, Enter, Escape, `?`)**,  
  > so that **I can navigate, filter, jump between views, and inspect entries at maximum velocity without reaching for the mouse.**
- **Context & Business Rationale:**
  Performance profiling is an intensive, iterative workflow. Engineers exploring thousands of requests need keyboard ergonomics matching modern IDEs (VS Code, Cursor). Vim bindings allow rapid scanning through entries, while the Command Palette provides fuzzy access to common actions (filtering errors, clearing filters, opening security audits).
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Opening and Navigating via Command Palette**
    ```gherkin
    Given the user is on any view in the Analysor Web UI
    When the user presses `Cmd + K` (or `Ctrl + K` on Linux/Windows)
    Then the Command Palette modal opens with focus trapped in the search input
    When the user types "errors" and presses Enter
    Then the modal closes, the Requests tab opens, and the "Errors Only" filter is immediately active
    ```
  - **Scenario 2: Vim-Style List Traversal (`j` / `k`)**
    ```gherkin
    Given the Requests table is active with no text input focused
    When the user presses `j`
    Then the row selection cursor moves down to the next request
    When the user presses `k`
    Then the row selection cursor moves up to the previous request
    When the user presses `Enter`
    Then the selected request expands or opens in the Entry Detail Inspector
    When the user presses `Escape`
    Then expanded entries collapse or the cursor selection clears
    ```
  - **Scenario 3: Form Input Shortcut Isolation**
    ```gherkin
    Given the user has clicked inside the search text input field
    When the user types the letters "j", "k", or presses "Enter"
    Then the characters are entered into the search input as text
    And table cursor movements or entry modal openings are suppressed
    ```
- **Technical & Architectural Mapping:**
  - `src/components/shared/CommandPalette.tsx`: Fuzzy searchable command modal with keyboard selection
  - `src/hooks/useRequestShortcuts.ts`: Window event listener for `j`, `k`, arrows, Enter, and Escape
  - `src/components/shared/KeyboardShortcutsModal.tsx`: Global shortcut reference sheet (`?` key)
  - `src/lib/useFocusTrap.ts`: Accessibility focus-trap hook preventing background tabbing
- **Priority & Complexity:** `P2` | **Story Points:** `3`

---

## Epic 2: Visual Waterfall & Critical Path Analysis

### US-WAT-01: Interactive Sequential Phase Waterfall Timeline Visualization

- **Story ID:** `US-WAT-01`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Backend API Developer (`P-BACK`)
- **Agile Statement:**
  > As a **Frontend Performance Engineer**,  
  > I want a **horizontal timeline waterfall displaying the sequential execution and concurrency of all requests color-coded by connection phase (Blocked, DNS, SSL, Connect, Send, TTFB/Wait, Receive)**,  
  > so that **I can visualize network congestion, browser connection queuing limits (6 TCP sockets per domain), and waterfall cascading.**
- **Context & Business Rationale:**
  Tables display metrics as static numbers, but network performance is fundamentally chronological. An asset that took 300ms might have blocked rendering for 2 seconds because it was queued behind other domain requests. The visual waterfall reveals concurrency cliffs, SSL handshake bottlenecks, and delayed resource discovery.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Visual Phase Timing Alignment**
    ```gherkin
    Given a HAR recording of a complete web page load
    When the user opens the "Waterfall" tab
    Then each request is rendered as a row containing HTTP method, status badge, hostname, path, and duration
    And a horizontal bar is rendered with horizontal offset corresponding to `startedAt - captureStartTime`
    And the bar is partitioned into distinct theme colors for Blocked (gray), DNS (blue), Connect (orange), SSL (purple), Send (green), Wait/TTFB (teal), and Receive (cyan)
    ```
  - **Scenario 2: Hover Synchronization & Entry Selection**
    ```gherkin
    Given the waterfall view is displayed
    When the user hovers over a phase segment in a waterfall bar
    Then a native tooltip displays the phase name and exact duration in milliseconds (e.g. "wait: 21,432 ms")
    When the user clicks the waterfall row
    Then the request is selected and the user can jump directly into the Entry Detail inspector
    ```
  - **Scenario 3: Zero or Malformed Timestamp Fault-Tolerance**
    ```gherkin
    Given a HAR archive where some entries lack `startedDateTime` or have invalid ISO strings
    When the waterfall engine calculates `timelineSpan()`
    Then entries with invalid timestamps fall back safely to 0ms offsets without breaking layout math
    And the timeline renders valid entries with correct relative alignment
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/waterfall/WaterfallView.tsx`: Timeline container and header axis
  - `src/lib/waterfall.ts`: Pure timeline geometry helpers (`timelineSpan()`, `computeTicks()`, `fitScale()`, `timelineWidth()`)
  - `src/lib/timings.ts`: Constant color and segment definitions `TIMING_SEGMENTS`
  - `@tanstack/react-virtual`: Virtualized rendering of waterfall rows for high performance
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-WAT-02: Canvas Scaling, Dynamic Zoom/Pan, Fit-to-Capture & Critical Path Bottleneck Highlighting

- **Story ID:** `US-WAT-02`
- **Persona:** Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Frontend Performance Engineer**,  
  > I want to **zoom in/out on specific time intervals, fit the entire capture to my screen width, and highlight critical path bottlenecks**,  
  > so that **I can inspect microsecond-level script executions as easily as multi-minute long-poll network flows.**
- **Context & Business Rationale:**
  Captures span diverse timescales: a fast single-page app might load in 800ms, while a complex enterprise dashboard with polling or background workers might span 60 seconds. Static timelines are either unreadable due to compression or require infinite horizontal scrolling. Dynamic zoom scaling and "Fit to Capture" ensure usability across all session durations.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Zooming In on Dense Request Clusters**
    ```gherkin
    Given a 30-second capture where 80 requests execute concurrently within the first 1.5 seconds
    When the user clicks the "+" (Zoom In) button repeatedly
    Then the `msPerPx` scaling factor decreases proportionally
    And the timeline axis tick labels dynamically re-calculate to finer intervals (e.g., from 5s intervals down to 100ms intervals)
    And horizontal scrolling allows panning across the expanded timeline
    ```
  - **Scenario 2: One-Click "Fit to Capture" Restoration**
    ```gherkin
    Given the user has zoomed deep into a 500ms time slice
    When the user clicks the "Fit" button
    Then the zoom scale resets to `fitScale(maxSpan, containerWidth)`
    And the entire duration from the first request start to the last request end fits within the visible container width
    ```
  - **Scenario 3: Highlight Long Server TTFB Stalls in Red/Amber**
    ```gherkin
    Given an archive containing requests with wait times exceeding 5,000ms or 80% of request duration
    When the waterfall view renders these requests
    Then the row background displays a subtle warning tint (`bg-err/[0.05]`)
    And the wait segment clearly dominates the bar, alerting the engineer to server-side stalls
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/waterfall/WaterfallView.tsx`: Zoom state (`msPerPx`), ResizeObserver listener, and tick header
  - `src/lib/waterfall.ts`: Tick distribution generator `computeTicks()` ensuring clean rounded intervals
  - `src/lib/format.ts`: `formatRelative()` and `formatMs()` for time display
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

## Epic 3: Side-by-Side Diff & Regression Engine

### US-DIF-01: Baseline vs. Target Headline Network Delta Comparison

- **Story ID:** `US-DIF-01`
- **Persona:** QA Automation Engineer (`P-QA`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **QA Automation Engineer**,  
  > I want to **compare two HAR files side-by-side (Baseline vs. Target) to see headline deltas in total requests, total transferred bytes, and average latency**,  
  > so that **I can verify whether a new software release introduces network bloat or performance degradation.**
- **Context & Business Rationale:**
  During pull request reviews and pre-release QA, teams must verify performance impact. Did a new feature bundle inadvertently pull in 3MB of unminified dependencies? Did total API requests jump from 15 to 45? The Side-by-Side Diff Engine immediately answers these questions with clear color-coded deltas (green improvements, red regressions).
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Baseline vs Target Comparison with Regressions**
    ```gherkin
    Given the user has loaded "baseline-v1.0.har" (50 requests, 1.2 MB, 180ms avg)
    And loaded "release-v1.1.har" (65 requests, 2.4 MB, 290ms avg)
    When the user navigates to the "Diff" tab
    Then the Headline Delta comparison renders:
      | Metric | Baseline | Target | Delta |
      | Requests | 50 | 65 | +15 (Red) |
      | Transferred | 1.2 MB | 2.4 MB | +1.2 MB (Red) |
      | Avg Latency | 180 ms | 290 ms | +110 ms (Red) |
    ```
  - **Scenario 2: Performance Improvement Delta**
    ```gherkin
    Given an optimization branch reduces bundle size from 3.0 MB to 900 KB
    When comparing the two captures in Diff view
    Then the transferred bytes delta is rendered in green as `-2.1 MB`
    And summary counters show added, removed, and changed endpoint tallies
    ```
  - **Scenario 3: Single File Loaded Fallback**
    ```gherkin
    Given only one HAR file is currently loaded in the session
    When the user navigates to the "Diff" tab
    Then the view prompts "Select two captures to compare"
    And provides an Upload button allowing the user to load a second archive immediately
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/diff/DiffView.tsx`: Main side-by-side diff container
  - `src/lib/diff.ts`: `diffHars()` pure difference algorithm matching requests by Method + URL key
  - `src/lib/format.ts`: `formatDeltaBytes()` and `formatDeltaMs()` formatting negative/positive deltas
  - `src/store/slices/fileSlice.ts`: Store state managing `activeId` and `compareId`
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

### US-DIF-02: Endpoint-Level Regression Breakdown (Added, Removed, Regressed Latencies & Payloads)

- **Story ID:** `US-DIF-02`
- **Persona:** Backend API Developer (`P-BACK`), QA Automation Engineer (`P-QA`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want a **detailed endpoint-by-endpoint diff table highlighting newly added endpoints, removed endpoints, status code changes, and latency/payload regressions**,  
  > so that **I can pinpoint the exact microservice or asset responsible for a release regression.**
- **Context & Business Rationale:**
  High-level metrics tell teams *that* a regression occurred, but endpoint diffing reveals *why*. If average latency spiked by 120ms, seeing that `/api/v2/user/feed` jumped from 200ms to 2,100ms or returned HTTP 500 instead of 200 provides instant root-cause clarity for engineering teams.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Endpoint Latency and Status Regression Detection**
    ```gherkin
    Given baseline and current HAR files loaded in the Diff View
    When a common endpoint `GET /api/checkout` returned 200 (150ms) in baseline and 500 (1,800ms) in current
    Then the endpoint appears under "Changed Endpoints"
    And status is displayed with badge transition: `200 → 500` in amber/red
    And latency delta is displayed as `+1.65 s` in red
    And clicking the row navigates directly to that entry's inspector
    ```
  - **Scenario 2: Filtering Diff Categories (Added, Removed, Changed)**
    ```gherkin
    Given a comparison with 10 added endpoints, 5 removed endpoints, and 12 changed endpoints
    When the user clicks the "Added" category pill
    Then the list filters to show only the 10 newly introduced endpoints with "+ added" green badges
    And the user can search by URL string to isolate specific paths
    ```
  - **Scenario 3: Repeated Identical URL Matching Precision**
    ```gherkin
    Given baseline and current archives both contain multiple polling requests to `GET /api/poll`
    When `diffHars()` matches entries between captures
    Then occurrences are paired sequentially without crashing or duplicating keys
    And surplus calls in either capture are accurately classified as added or removed
    ```
- **Technical & Architectural Mapping:**
  - `src/components/pages/diff/DiffView.tsx`: `DiffRow` component rendering status and latency shifts
  - `src/lib/diff.ts`: `diffHars()`, `DiffEntry`, and URL canonicalization
  - `src/store/slices/fileSlice.ts`: `selectEntryInFile()` switching active file and focusing request
- **Priority & Complexity:** `P1` | **Story Points:** `5`

---

## Epic 4: Automated ROI Optimization Hunter

### US-ROI-01: Algorithmic Outlier & Extreme TTFB Stall Detection (22-Second Bottleneck Hunter)

- **Story ID:** `US-ROI-01`
- **Persona:** Backend API Developer (`P-BACK`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want the **ROI Optimization Hunter to automatically detect duration outliers (such as 22-second backend TTFB stalls) and compute composite ROI scores (0–100)**,  
  > so that **I can instantly identify the single bottleneck whose resolution yields 80-90% of total latency recovery.**
- **Context & Business Rationale:**
  In many performance incidents, pages feel agonizingly slow not because of dozens of 10ms micro-inefficiencies, but because a single unindexed database query or synchronous external API call stalls for 15–25 seconds. Traditional tools present a flat list of hundreds of requests where these critical outliers get buried. Analysor's ROI Hunter scores requests algorithmically based on median deviation, TTFB proportion, and total elapsed page time share.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Detecting a 22-Second Backend TTFB Stall**
    ```gherkin
    Given a HAR capture with 150 requests where median duration is 85ms
    And one API request `GET /api/reports/annual` took 22,400ms with a 21,800ms TTFB wait
    When the user views the ROI analysis in the Web UI or CLI
    Then `GET /api/reports/annual` is ranked as Target #1 with an ROI Score between 95 and 100
    And its category is flagged as "Backend Bottleneck (Long TTFB)"
    And the recommendation states: "Server took 21.80 s (97% of total request time) to respond. Optimize database queries or add server caching."
    And potential savings is calculated as `~22.32 s`
    ```
  - **Scenario 2: Outlier Bonus Weighting for Extreme Latencies**
    ```gherkin
    Given requests exceeding 5,000ms, 10,000ms, and 20,000ms thresholds
    When `computeRoi()` calculates composite scores
    Then outlier bonuses (+10 for >=5s, +15 for >=10s, +25 for >=20s) are added to elevate critical anomalies to Rank #1
    ```
  - **Scenario 3: Flat Well-Balanced Profile Edge Case**
    ```gherkin
    Given an optimized capture where all requests complete within 30ms to 120ms with low variance
    When the ROI Hunter evaluates the capture
    Then no false-alarm high-severity targets are generated
    And Quick Wins outputs: "Network profile is well balanced; no extreme duration outliers detected."
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/roi.ts`: `computeRoi()`, `RoiAnalysis`, `RoiTarget`, and composite scoring formula
  - `src/components/pages/summary/SummaryView.tsx`: ROI Optimization Target card widgets in Summary
  - `src/components/pages/requests/RequestsView.tsx`: ROI Mode table view sorting entries by ROI score
  - `src/cli/commands/roi.ts`: Terminal command `analysor roi`
  - `src/mcp/server.ts`: Tool `get_roi_analysis`
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-ROI-02: Payload Bloat, Missing Text Compression & Duplicate Request Identification

- **Story ID:** `US-ROI-02`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Site Reliability Engineer (`P-SRE`)
- **Agile Statement:**
  > As a **Frontend Performance Engineer**,  
  > I want the **ROI Hunter to detect oversized payloads (>500KB), uncompressed text assets (>10KB without gzip/brotli), and redundant duplicate requests**,  
  > so that **I can eliminate bandwidth waste, reduce mobile data consumption, and prevent accidental N+1 frontend fetches.**
- **Context & Business Rationale:**
  Misconfigured CDNs frequently serve JavaScript bundles or JSON endpoints without HTTP compression (`content-encoding: gzip/br`), causing 10MB transfers that could have been 1.2MB. Additionally, improper React hooks or state churn can trigger 5 identical fetches for the same configuration endpoint. Detecting these automated patterns saves massive CDN egress costs and speeds up client load times.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Flagging Uncompressed Text Payloads**
    ```gherkin
    Given a request returning a 450 KB JavaScript bundle with HTTP 200
    And the response headers do NOT contain `content-encoding: gzip`, `br`, or `zstd`
    When the ROI Hunter scans the archive
    Then the target is categorized as "Uncompressed Asset"
    And the recommendation states: "Text resource (450 KB) is uncompressed. Enable gzip or brotli compression to save ~70% bandwidth."
    ```
  - **Scenario 2: Identifying Redundant Duplicate Requests**
    ```gherkin
    Given a client single-page application that issues `GET /api/config` 4 separate times during startup
    When ROI analysis runs
    Then the entry is flagged with category "Redundant Duplicate"
    And the recommendation suggests: "Identical URL fetched multiple times. Cache response or deduplicate client-side requests."
    ```
  - **Scenario 3: Non-Text Binary Asset Exemption**
    ```gherkin
    Given an uncompressed image (e.g. `image/png` or `video/mp4`) of 800 KB
    When evaluated for compression miss
    Then `isTextMime()` returns false and does NOT misclassify the image as a missing Gzip text asset
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/roi.ts`: `isTextMime()`, `hasCompressionHeader()`, and URL frequency map logic
  - `src/lib/insights.ts`: `analyzeHarPerformance()` heuristic rules
  - `src/components/pages/requests/RequestsRow.tsx`: ROI badges and category markers
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

### US-ROI-03: Actionable Executive ROI Report & Quick Wins Generation

- **Story ID:** `US-ROI-03`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Engineering Manager
- **Agile Statement:**
  > As an **Engineering Lead**,  
  > I want to **generate a downloadable standalone Executive Performance HTML Report with actionable Quick Wins and cumulative potential savings metrics**,  
  > so that **I can present clear performance ROI proposals to stakeholders and justify sprint allocations.**
- **Context & Business Rationale:**
  Engineers frequently struggle to convey the business value of technical debt refactoring to product owners. A standalone, beautifully formatted executive report demonstrating that resolving two database queries will recover 65% of total page load time transforms technical metrics into compelling business cases.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Generating and Downloading Executive HTML Report**
    ```gherkin
    Given an analyzed HAR capture on the Summary View
    When the user clicks the "Executive Report" button
    Then a standalone self-contained HTML file `analysor-executive-report-<name>.html` is generated and downloaded
    And opening the file in any browser displays the Performance Score (0-100), Network KPI Summary, Top ROI Targets table, and Quick Wins list without external stylesheet dependencies
    ```
  - **Scenario 2: Cumulative Potential Savings Calculation**
    ```gherkin
    Given an archive where the top 3 bottlenecks account for 18 seconds of a 24-second page load
    When the ROI Hunter computes `cumulativeSavingsPercent`
    Then the Summary View and Executive Report display: "Cumulative Potential Savings: ~75% total duration reduction (18.00 s)"
    ```
  - **Scenario 3: Executive Report with Baseline Comparison**
    ```gherkin
    Given two files are loaded in compare mode
    When the Executive Report is downloaded
    Then the report includes a Comparison section detailing request count, byte, and latency deltas between the two captures
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/report.ts`: `downloadExecutiveReport()` and `generateExecutiveReportHtml()`
  - `src/lib/roi.ts`: `quickWins` heuristics and cumulative calculation logic
  - `src/components/pages/summary/SummaryView.tsx`: Executive report UI trigger button
- **Priority & Complexity:** `P1` | **Story Points:** `2`

---

## Epic 5: Zero-Trust Security Audit & Redaction

### US-SEC-01: Automated Secret, Credential & Token Scanning Across HTTP Lifecycle

- **Story ID:** `US-SEC-01`
- **Persona:** DevSecOps / Security Auditor (`P-SECOPS`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **DevSecOps Security Auditor**,  
  > I want the system to **automatically scan uploaded HAR files for leaked credentials, Bearer tokens, API keys, session cookies, and sensitive payload parameters**,  
  > so that **sensitive production secrets and user credentials are never accidentally shared or exposed.**
- **Context & Business Rationale:**
  HAR files record verbatim HTTP transactions. They are the #1 source of unintentional token leakage when developers share network captures on public GitHub issues, Slack channels, or ticketing systems (Zendesk, Jira). Automated scanning across 20+ known authentication header patterns, JWT regexes, and sensitive JSON payload keys prevents catastrophic credential exposure.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Immediate Alert on Sensitive Headers & Tokens**
    ```gherkin
    Given a HAR file containing `Authorization: Bearer eyJhbGciOi...`, `x-api-key: secret_12345`, and session cookies
    When the file is loaded into the Analysor Web UI or scanned via CLI
    Then the system identifies all instances across Request Headers, Response Headers (Set-Cookie), Cookies, Query Params, and Post Data
    And a prominent Security Notice badge appears in the UI header: "Security Alert: X sensitive tokens found"
    ```
  - **Scenario 2: Query String and URL Credential Detection**
    ```gherkin
    Given a request URL `https://api.stripe.com/v1/charges?api_key=sk_live_998877`
    When scanned for secrets
    Then the finding is logged under location "Query Parameter" with name "api_key"
    And a truncated safe snippet `sk_live_9988...` is displayed in the audit table
    ```
  - **Scenario 3: Nested JSON Body Secret Detection**
    ```gherkin
    Given a `POST /login` request containing body `{"user": "admin", "password": "SuperSecretPassword123"}`
    When the scanner parses post data
    Then it parses the JSON object, flags the "password" key, and increments `bodySecretsCount`
    And does not trigger false positives if the value is already `[REDACTED]`
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/security/patterns.ts`: `SENSITIVE_HEADER_EXACT`, `SENSITIVE_PARAM_NAMES`, `JWT_REGEX`, `isSensitiveHeader()`, `isSensitiveParam()`
  - `src/lib/security/scanner.ts`: `scanHarForSecrets()` returning `SecurityAuditResult` and `SecurityFinding[]`
  - `src/components/shared/SecurityAuditModal.tsx`: Interactive audit modal listing findings
  - `src/components/shared/security/FindingsList.tsx`: Tabular view of findings with location, name, and snippet
  - `src/cli/commands/scan.ts`: CLI command `analysor scan`
  - `src/mcp/server.ts`: Tool `security_scan`
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-SEC-02: 1-Click Sanitized HAR Redaction, In-Memory Scrubbing & Privacy Export

- **Story ID:** `US-SEC-02`
- **Persona:** DevSecOps / Security Auditor (`P-SECOPS`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **Full-Stack Developer**,  
  > I want to **sanitize an archive with 1 click by redacting all credentials, cookies, and tokens in memory and exporting a scrubbed HAR file**,  
  > so that **I can safely upload the capture to public bug reports or share it with external vendors without compromising security.**
- **Context & Business Rationale:**
  Telling developers "don't share HARs with tokens" leads to friction, skipped bug reports, or manual edits that corrupt JSON syntax. Providing 1-click automated redaction that replaces tokens with `[REDACTED]` in headers, cookies, URL queries, and JSON/form post bodies ensures zero-leakage compliance with zero friction.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: One-Click Redact and Download**
    ```gherkin
    Given an active HAR file with 18 credential findings
    When the user opens the Security Audit Modal and clicks "Redact & Download Safe HAR"
    Then all sensitive headers become `[REDACTED]` (or `Bearer [REDACTED]`)
    And all cookie values become `[REDACTED]`
    And sensitive query string parameters in `request.url` and `queryString` are scrubbed
    And a sanitized file named `<name>.sanitized.har` is downloaded
    And re-scanning the downloaded file produces exactly 0 findings ("Clean")
    ```
  - **Scenario 2: In-Place In-Memory and IndexedDB Scrubbing**
    ```gherkin
    Given an open session with exposed production tokens
    When the user selects "Sanitize In-Place"
    Then the active HAR in the Zustand store and IndexedDB database is updated with redacted values
    And the UI security alert banner switches from warning amber to green "Clean"
    ```
  - **Scenario 3: Preserving Non-Sensitive Request Context**
    ```gherkin
    Given a request with `Content-Type: application/json`, `User-Agent: Mozilla/5.0...`, and `Authorization: Bearer xyz`
    When redacted
    Then `Content-Type` and `User-Agent` are preserved unmodified
    And only `Authorization` is sanitized to `Bearer [REDACTED]`
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/security/redactor.ts`: `redactHarDoc()`, `redactUrlString()`, `redactFormUrlEncoded()`, `redactObject()`
  - `src/components/shared/SecurityAuditModal.tsx`: Redaction execution handlers
  - `src/components/shared/security/RedactionOptions.tsx`: Action buttons ("In-Place", "Download Only", "Redact & Download")
  - `src/store/slices/fileSlice.ts`: Action `sanitizeFile()` updating memory and IndexedDB storage
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

## Epic 6: Offline-First Zero-Reupload Persistence & Multi-Capture Session Management

### US-OFF-01: Zero-Reupload IndexedDB Session Hydration & Asynchronous Web Worker Parsing

- **Story ID:** `US-OFF-01`
- **Persona:** Frontend Performance Engineer (`P-PERF`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **Developer**,  
  > I want my **loaded HAR archives to persist in browser IndexedDB and parse asynchronously in a background Web Worker**,  
  > so that **I can refresh my browser or return days later without re-uploading files, and large 100MB+ archives parse without freezing the UI.**
- **Context & Business Rationale:**
  Most online HAR viewers require users to re-upload files on every page reload, and upload data to remote servers—posing serious confidentiality risks. Analysor guarantees 100% offline safety: data never leaves the browser. By persisting parsed files in local IndexedDB (`har_visualizer_db`) and offloading JSON parsing to a Web Worker, Analysor delivers a seamless desktop-grade web application experience.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Non-Blocking Web Worker Parsing for 100MB+ Captures**
    ```gherkin
    Given a large 150 MB HAR archive file
    When the user drops the file onto the Analysor DropZone
    Then the UI displays a LoadingOverlay with stage "reading" then "parsing"
    And the main UI thread remains responsive (buttons can be clicked, animations run) because parsing executes in `src/lib/parseWorker.ts`
    And once parsed, the file immediately renders in the dashboard
    ```
  - **Scenario 2: Automatic Session Hydration on Page Reload**
    ```gherkin
    Given the user has loaded 3 HAR archives into Analysor
    When the user refreshes the browser page (`F5`) or closes and re-opens the tab
    Then `initStorage()` automatically queries IndexedDB
    And all 3 archives, their normalized structures, and active tab selections are restored
    And no manual file re-upload is required
    ```
  - **Scenario 3: Graceful Handling of Corrupted or Non-HAR JSON**
    ```gherkin
    Given a user attempts to drop an invalid JSON file or a text file
    When the Web Worker parser processes the string
    Then a clean error is returned: "Invalid HAR format: missing log.entries array"
    And the UI displays an error notification without crashing the application
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/storage.ts`: IndexedDB wrapper (`openDb()`, `saveHarFileToStorage()`, `getAllHarFilesFromStorage()`)
  - `src/lib/parseWorker.ts`: Web Worker script executing `parseHar()` off-main-thread
  - `src/lib/parseClient.ts`: Promise-based Web Worker client `parseInWorker()`
  - `src/store/slices/fileSlice.ts`: `initStorage()` and `loadFiles()` lifecycle actions
  - `src/components/shared/LoadingOverlay.tsx`: Non-blocking progress indicator
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-OFF-02: Multi-Archive Tab Workspace, Archive Decompression (.gz/.zip) & Storage Diagnostics

- **Story ID:** `US-OFF-02`
- **Persona:** QA Automation Engineer (`P-QA`), Full-Stack Developer (`P-FULL`)
- **Agile Statement:**
  > As a **QA Automation Engineer**,  
  > I want to **manage multiple archives concurrently in a tabbed workspace, directly upload compressed `.har.gz` or `.zip` bundles, and inspect storage diagnostics**,  
  > so that **I can organize and switch between different test runs effortlessly without storage exhaustion.**
- **Context & Business Rationale:**
  Capturing long end-to-end test runs results in compressed `.har.gz` or multi-file `.zip` archives. Forcing users to manually decompress them before analysis creates friction. Analysor includes built-in `fflate` streaming decompression and a multi-tab interface with storage management diagnostics.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Direct Ingestion of Compressed `.zip` Archive Containing Multiple HARs**
    ```gherkin
    Given a compressed archive `staging-test-suite.zip` containing 3 `.har` files
    When the user drops the `.zip` file into Analysor
    Then `decompressFile()` extracts all 3 archives in memory
    And each HAR is parsed, saved to IndexedDB, and added as an individual tab in the FileTabs bar
    And the user can switch between them with one click
    ```
  - **Scenario 2: Tab Switching and Active File Selection**
    ```gherkin
    Given multiple file tabs displayed in the header
    When the user clicks on tab "production-run-2.har"
    Then `activeId` updates in the store
    And Summary, Requests, Waterfall, and ROI views immediately refresh to reflect the selected file's data
    ```
  - **Scenario 3: Developer Diagnostics & Storage Purge**
    ```gherkin
    Given developer diagnostics enabled via `VITE_ENABLE_DEVTOOLS=true` while running `npm run dev`
    When the user clicks the floating "Dev Inspector" tool
    Then a modal opens displaying IndexedDB item count, estimated byte size, and Web Worker status
    And clicking "Purge Storage" clears IndexedDB safely with a confirmation dialog
    ```
- **Technical & Architectural Mapping:**
  - `src/lib/decompress.ts`: `decompressFile()` using `fflate` for `.gz` and `.zip` expansion
  - `src/components/shell/FileTabs.tsx`: Tabbed capture selector bar with close buttons
  - `src/components/shared/DevToolsModal.tsx`: Storage and runtime diagnostics panel
  - `src/lib/diagnostics.ts`: `getSystemDiagnostics()` querying storage quotas
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

## Epic 7: Standalone Developer CLI Tooling (`analysor`)

### US-CLI-01: Headless Archive Ingestion, Repository Indexing & Tagging (`import`, `list`)

- **Story ID:** `US-CLI-01`
- **Persona:** QA Automation Engineer (`P-QA`), DevSecOps Auditor (`P-SECOPS`)
- **Agile Statement:**
  > As a **QA Automation Engineer**,  
  > I want to **import HAR archives into project storage with metadata tags and list available archives via terminal (`analysor import`, `analysor list`)**,  
  > so that **I can organize network captures systematically across test suites and CI runs.**
- **Context & Business Rationale:**
  Modern automation pipelines produce HAR files during Playwright/Cypress runs. Developers need a standardized CLI to catalogue captures in `.analysor/archives/` with semantic tags (e.g. `auth-flow`, `checkout-v2`) and machine-readable JSON indexes for automated queryability.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Importing an Archive with Custom Tags**
    ```gherkin
    Given a HAR file located at `~/Downloads/login-test.har`
    When the engineer executes:
      `analysor import ~/Downloads/login-test.har --tag auth --tag regression`
    Then the archive is copied into `.analysor/archives/<id>.har`
    And `.analysor/archives/index.json` is updated with ID, capturedAt, entryCount, fileSizeBytes, and tags
    And terminal outputs a success badge with the generated Archive ID
    ```
  - **Scenario 2: Listing Archives with Tag Filtering & JSON Output**
    ```gherkin
    Given multiple archives imported into `.analysor/archives/`
    When the engineer executes `analysor list --tag auth --json`
    Then the CLI outputs a valid JSON array containing metadata objects matching the "auth" tag
    And the process exits with status code 0
    ```
  - **Scenario 3: Importing Non-Existent File Error Handling**
    ```gherkin
    When the engineer executes `analysor import ./missing-file.har`
    Then the CLI logs "Error: Archive file not found at: ./missing-file.har" to stderr
    And exits with non-zero exit code 1
    ```
- **Technical & Architectural Mapping:**
  - `bin/analysor.ts`: CLI entrypoint
  - `src/cli/index.ts`: Command router
  - `src/cli/commands/import.ts`: Ingestion implementation
  - `src/cli/commands/list.ts`: Archive listing and formatting
  - `src/cli/storage.ts`: Filesystem index manager (`readIndex()`, `writeIndex()`, `importArchive()`)
- **Priority & Complexity:** `P0` | **Story Points:** `2`

---

### US-CLI-02: Terminal KPI Profiling & ROI Bottleneck Auditing (`summary`, `roi`)

- **Story ID:** `US-CLI-02`
- **Persona:** Backend API Developer (`P-BACK`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Backend API Developer**,  
  > I want to **inspect headline metrics and run ROI bottleneck analysis directly in my terminal (`analysor summary`, `analysor roi`)**,  
  > so that **I can diagnose server stalls and performance outliers without leaving my terminal or starting a browser.**
- **Context & Business Rationale:**
  Developers working over SSH on remote dev servers or local tmux sessions want instant answers without context switching to a browser GUI. Running `analysor roi <archive>` provides ranked bottleneck insights, category classifications, and potential duration recovery figures in formatted CLI tables or JSON streams.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Formatted Terminal Summary Inspection**
    ```gherkin
    Given an archive ID `2026-09-05-auth-flow` in storage
    When the developer executes `analysor summary 2026-09-05-auth-flow`
    Then a formatted ANSI table outputs Total Requests, Total Bytes, Latency Percentiles (p50, p90, p99), Status Breakdown, and Slowest Requests
    ```
  - **Scenario 2: Running Terminal ROI Analysis with Top-N Limit**
    ```gherkin
    Given an archive containing severe backend stalls
    When the developer executes `analysor roi 2026-09-05-auth-flow --top 3`
    Then the CLI outputs a formatted table listing Top 3 ROI targets with Rank, ROI Score badge, Duration, Status, Category, and URL
    And displays Quick Wins and Cumulative Potential Savings percentage
    ```
  - **Scenario 3: Scriptable JSON Output for CLI Piping**
    ```gherkin
    When the developer executes `analysor roi 2026-09-05-auth-flow --json | jq .cumulativeSavingsPercent`
    Then the CLI outputs valid JSON without ANSI color codes
    And `jq` parses the floating-point savings percentage cleanly
    ```
- **Technical & Architectural Mapping:**
  - `src/cli/commands/summary.ts`: Summary command implementation
  - `src/cli/commands/roi.ts`: Terminal ROI Hunter command
  - `src/cli/formatters.ts`: ANSI colors, table printer (`printTable`), status badges
  - `src/lib/roi.ts`: Pure ROI engine
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

### US-CLI-03: CI/CD Quality-Gate Network Diffing & Security Auditing (`diff`, `scan` with `--json`)

- **Story ID:** `US-CLI-03`
- **Persona:** DevSecOps Auditor (`P-SECOPS`), QA Automation Engineer (`P-QA`)
- **Agile Statement:**
  > As a **DevSecOps Engineer**,  
  > I want to **run automated regression diffing and secret scanning in CI/CD pipelines with structured JSON output (`analysor diff --json`, `analysor scan --json`)**,  
  > so that **pull requests that introduce latency regressions or leak sensitive credentials fail build checks automatically.**
- **Context & Business Rationale:**
  Preventing performance regressions and credential leaks must happen before code merges to main. By providing deterministic `--json` output and meaningful exit codes, `analysor diff` and `analysor scan` can be integrated directly into GitHub Actions, GitLab CI, or Jenkins pipelines as automated quality gates.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Automated CI Credential Gate**
    ```gherkin
    Given a CI job running after an end-to-end test suite that generated `test-run.har`
    When the pipeline executes `analysor scan test-run.har --json`
    Then the CLI returns a JSON object with `totalFindings`, `authHeadersCount`, `cookiesCount`, and `findings` list
    And if `totalFindings > 0`, the CI script can fail the step to prevent token leakage
    ```
  - **Scenario 2: Automated Latency Regression Gate**
    ```gherkin
    Given a baseline HAR and a PR branch HAR
    When the pipeline executes `analysor diff baseline.har pr-branch.har --json`
    Then the JSON output contains `deltas.requestsDelta`, `deltas.bytesDelta`, `deltas.avgTimeDelta`, and `changedCount`
    And any regression exceeding defined SLAs can trigger a PR comment or build failure
    ```
  - **Scenario 3: Clean Audit Zero-Exit Code**
    ```gherkin
    Given an archive with zero credential leaks
    When `analysor scan clean.har` is executed
    Then terminal prints `✓ No exposed credentials, secrets, or unredacted tokens found!`
    And exits with code 0
    ```
- **Technical & Architectural Mapping:**
  - `src/cli/commands/diff.ts`: CLI diff command
  - `src/cli/commands/scan.ts`: CLI security audit command
  - `src/lib/security/index.ts`: Security scanner engine
  - `src/lib/diff.ts`: Pure diff engine
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

### US-CLI-04: Instant Headless-to-Visual UI Session Launching (`view`)

- **Story ID:** `US-CLI-04`
- **Persona:** Full-Stack Developer (`P-FULL`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Full-Stack Developer**,  
  > I want to **launch the interactive Analysor Web GUI from my terminal with an archive pre-loaded (`analysor view <archive>`)**,  
  > so that **I can instantly transition from terminal investigation into visual waterfall and diff inspection.**
- **Context & Business Rationale:**
  Developers often triage logs or test outputs in terminal, identify a problematic capture ID, and want to inspect its waterfall visually. Instead of manually starting a dev server, opening a browser, and uploading the file, `analysor view` spins up the local web server and automatically opens the user's default browser with the archive pre-loaded.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Launching Web GUI with Pre-Loaded Archive**
    ```gherkin
    Given an archive `2026-09-05-auth-flow` stored in `.analysor/archives/`
    When the developer executes `analysor view 2026-09-05-auth-flow`
    Then a local HTTP server starts on port 5176 (or an incremented port if busy)
    And the system default browser opens automatically to `http://localhost:5176?archive=2026-09-05-auth-flow`
    And the Analysor Web UI loads with that archive pre-populated in the active tab
    ```
  - **Scenario 2: Launching Empty UI Session**
    ```gherkin
    When the developer executes `analysor view` without arguments
    Then the server starts and opens the clean dropzone UI ready for drag-and-drop
    ```
  - **Scenario 3: Port Conflict Auto-Resolution**
    ```gherkin
    Given another application is already listening on port 5176
    When `analysor view` is executed
    Then the CLI detects the conflict, binds to the next available port (e.g. 5177), and opens the browser to the new port
    ```
- **Technical & Architectural Mapping:**
  - `src/cli/commands/view.ts`: View command implementation
  - `src/cli/server.ts`: Local Vite/static HTTP preview server starter
  - `src/App.tsx`: URL search parameter listener (`?archive=...`) hydrating the store
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

## Epic 8: AI-Native Model Context Protocol (MCP) Server

### US-MCP-01: Universal Stdio MCP Server Registration & Archive Indexing (`list_archives`, `import_archive`, `manage_storage`)

- **Story ID:** `US-MCP-01`
- **Persona:** AI Developer using MCP (`P-AI`), Software Engineer with AI Assistant
- **Agile Statement:**
  > As an **AI Developer using Cursor, Claude Desktop, Anti-Gravity, or OpenCode**,  
  > I want to **connect Analysor as a Model Context Protocol (MCP) server over standard input/output (stdio) with archive storage tools (`list_archives`, `import_archive`, `manage_storage`)**,  
  > so that **my AI coding assistant can autonomously discover, import, and manage network captures within my project workspace.**
- **Context & Business Rationale:**
  AI coding agents are transforming software engineering, but feeding entire multi-megabyte HAR files directly into LLM prompts exhausts token context windows, incurs high API costs, and causes hallucinations. By exposing an MCP server over stdio conforming to the Model Context Protocol 1.30+ specification, AI agents can query and manage captures deterministically without context bloat.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: AI Discovers Available Project Archives**
    ```gherkin
    Given Analysor MCP server configured in `.cursor/mcp.json` or Anti-Gravity `mcp_config.json`
    When the user prompts the AI: "What network captures do we have for checkout?"
    Then the AI calls tool `list_archives` with parameter `{ "tag": "checkout" }`
    And receives a compact JSON array of archive descriptors (ID, date, entry count, size, tags)
    And accurately answers the user using under 200 tokens
    ```
  - **Scenario 2: Autonomous Archive Import by AI**
    ```gherkin
    When the AI is asked to import a newly generated Playwright test HAR from `./test-results/trace.har`
    Then the AI invokes tool `import_archive` with `{ "filePath": "./test-results/trace.har", "tags": ["e2e", "ci"] }`
    And receives confirmation metadata including the newly assigned Archive ID
    ```
  - **Scenario 3: Storage Pruning to Prevent Disk Bloat**
    ```gherkin
    When the AI is instructed to retain only the 5 most recent captures
    Then it invokes `manage_storage` with `{ "action": "prune", "keepCount": 5 }`
    And the server deletes obsolete files and returns the list of pruned IDs
    ```
- **Technical & Architectural Mapping:**
  - `bin/mcp.ts`: Stdio server runner script
  - `src/mcp/server.ts`: `McpServer` instance and tool definitions `list_archives`, `import_archive`, `manage_storage`
  - `@modelcontextprotocol/sdk`: MCP JSON-RPC 2.0 protocol implementation
  - `docs/mcp-setup.md`: Integration documentation for Cursor, Claude, Windsurf, Anti-Gravity, and OpenCode
- **Priority & Complexity:** `P0` | **Story Points:** `3`

---

### US-MCP-02: Token-Conscious Filtered Request Querying & Deep Entry Inspection (`query_requests`, `inspect_request`, `get_archive_summary`)

- **Story ID:** `US-MCP-02`
- **Persona:** AI Developer using MCP (`P-AI`), Backend API Developer (`P-BACK`)
- **Agile Statement:**
  > As an **AI Coding Agent**,  
  > I want to **query high-level summaries, filter network entries with pagination (`query_requests`), and inspect specific request details on demand (`inspect_request`)**,  
  > so that **I can diagnose bugs with pinpoint accuracy using minimal LLM tokens.**
- **Context & Business Rationale:**
  A 50MB HAR contains hundreds of thousands of raw lines. If an LLM attempts to ingest the entire file, it fails. Analysor's MCP architecture provides tiered query tools: first, `get_archive_summary` returns top-line percentiles; second, `query_requests` returns compact summaries of matching entries; third, `inspect_request` fetches full details only for the single suspicious request index.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: AI Isolates Failed API Endpoints**
    ```gherkin
    Given an archive with 800 requests where 2 requests failed with HTTP 500
    When the AI calls `query_requests` with `{ "archive": "2026-09-05-run", "errorsOnly": true }`
    Then the tool returns a compact JSON summary containing only the 2 failed requests (index, method, URL, status, duration, error)
    And consumes fewer than 300 LLM tokens
    ```
  - **Scenario 2: Deep Inspection of Specific Entry Index**
    ```gherkin
    Given the AI identified entry index 42 as a failing endpoint
    When the AI invokes `inspect_request` with `{ "archive": "2026-09-05-run", "entryIndex": 42 }`
    Then the tool returns request/response headers, query params, formatted timing breakdown, and the response body
    And if the response body exceeds 10,000 characters, it is cleanly truncated with `truncated: true` to protect context limit
    ```
  - **Scenario 3: Non-Existent Index Error Guard**
    ```gherkin
    When the AI calls `inspect_request` with an index out of bounds (e.g. index 9999 in an archive of 100 entries)
    Then the tool returns `isError: true` with message: "Entry index 9999 not found in archive. Archive has 100 entries (0-99)."
    And the AI can recover without failing the conversation
    ```
- **Technical & Architectural Mapping:**
  - `src/mcp/server.ts`: Tool handlers `get_archive_summary`, `query_requests`, `inspect_request`
  - `src/lib/stats.ts`: `computeStats()` and `filterEntries()`
  - `src/lib/har.ts`: `NormalizedEntry` detail extraction
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-MCP-03: Autonomous AI Performance Diagnostics, Cross-Capture Diffing & Secret Auditing (`get_roi_analysis`, `analyze_waterfall`, `compare_archives`, `security_scan`)

- **Story ID:** `US-MCP-03`
- **Persona:** AI Developer using MCP (`P-AI`), DevSecOps Auditor (`P-SECOPS`)
- **Agile Statement:**
  > As an **AI Assistant**,  
  > I want **specialized analysis tools (`get_roi_analysis`, `analyze_waterfall`, `compare_archives`, `security_scan`)**,  
  > so that **I can autonomously find 22-second bottlenecks, detect release regressions, audit security vulnerabilities, and recommend precise code fixes.**
- **Context & Business Rationale:**
  Developers increasingly prompt their AI: *"Why is the checkout page slow? Run an analysis and fix it."* Without Analysor tools, the AI must guess. With Analysor MCP tools, the AI runs `get_roi_analysis` to pinpoint that `/api/v2/pricing` has a 21.4s TTFB wait, reads the recommendation, locates the database query in code, and writes the optimization fix directly in the codebase.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: AI Pinpoints 22-Second Bottleneck via `get_roi_analysis`**
    ```gherkin
    When the AI is asked: "Find the biggest performance bottleneck in today's capture"
    Then the AI invokes `get_roi_analysis` with `{ "archive": "today-capture", "topN": 1 }`
    And receives Target #1 with ROI score, 22s duration, TTFB proportion, and recommendation
    And explains the root cause to the user with actionable next steps
    ```
  - **Scenario 2: AI Compares Two Captures for Release Regressions**
    ```gherkin
    When the AI is asked: "Compare v1.0 and v1.1 captures and tell me what changed"
    Then the AI calls `compare_archives` with `{ "baseArchive": "v1.0", "targetArchive": "v1.1" }`
    And receives request/byte/latency deltas and lists of added, removed, and changed endpoints
    And provides a structured executive regression summary
    ```
  - **Scenario 3: AI Conducts Security Audit Before Sharing**
    ```gherkin
    When the AI is asked: "Is this capture safe to share on GitHub?"
    Then the AI calls `security_scan` with `{ "archive": "staging-capture" }`
    And if `totalFindings > 0`, warns the user of exposed Bearer tokens or cookies and advises running redaction
    ```
- **Technical & Architectural Mapping:**
  - `src/mcp/server.ts`: Tools `get_roi_analysis`, `analyze_waterfall`, `compare_archives`, `security_scan`, `open_in_ui`
  - `src/lib/roi.ts`: Pure ROI calculations
  - `src/lib/diff.ts`: Archive diffing logic
  - `src/lib/security/scanner.ts`: Security scanner
  - `src/lib/insights.ts`: Waterfall performance heuristics
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

## Epic 9: Chrome DevTools Extension (Manifest V3)

### US-EXT-01: 1-Click Toolbar Popup Traffic Recording with CDP Debugger Integration

- **Story ID:** `US-EXT-01`
- **Persona:** Full-Stack Developer (`P-FULL`), Frontend Performance Engineer (`P-PERF`)
- **Agile Statement:**
  > As a **Developer testing local or production applications**,  
  > I want a **1-Click browser toolbar extension popup that records complete network traffic using Chrome DevTools Protocol (CDP)**,  
  > so that **I can capture authenticated requests with cookies and full payloads without keeping DevTools open or configuring proxy certificates.**
- **Context & Business Rationale:**
  Capturing network traffic often requires configuring invasive MITM proxies (Charles, Fiddler) which break SSL, or keeping Chrome DevTools open—which alters viewport dimensions, triggers mobile breakpoint changes, and adds debugger overhead. Analysor's Manifest V3 extension utilizes the native `chrome.debugger` API to capture clean, untampered HTTP/HTTPS traffic with 1 click from the browser toolbar.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Starting and Stopping Toolbar Recording**
    ```gherkin
    Given the user has installed the Analysor Chrome Extension (Manifest V3)
    When the user navigates to `http://localhost:3000` and clicks the extension icon in the browser toolbar
    And clicks "▶ Start Recording"
    Then `chrome.debugger.attach` enables the CDP `Network` domain
    And a pulsing red "REC" badge appears on the extension icon in the toolbar
    When the user completes their user journey and clicks "■ Stop & Save HAR"
    Then the debugger detaches, the badge clears, and a valid HAR 1.2 file is automatically downloaded to `Downloads/analysor-capture-YYYY-MM-DD-HH-MM-SS.har`
    ```
  - **Scenario 2: Live Request & Byte Counter in Popup**
    ```gherkin
    Given an active recording in progress
    When network requests are fired by the tab
    Then the popup displays live counters for "Requests captured: X" and "Data transferred: Y KB"
    ```
  - **Scenario 3: Tab Closure or Navigation Recovery**
    ```gherkin
    Given an active recording in progress on Tab #4
    When the user closes Tab #4 before clicking Stop
    Then `chrome.debugger.onDetach` cleans up internal state
    And the service worker resets `recording = false` without memory leakage or zombie sessions
    ```
- **Technical & Architectural Mapping:**
  - `extension/manifest.json`: Manifest V3 definition with permissions `debugger`, `activeTab`, `storage`, `downloads`, `tabs`
  - `extension/background.js`: Service worker managing CDP session (`Network.enable`, `Network.requestWillBeSent`, `Network.responseReceived`, `Network.loadingFinished`, `Network.getResponseBody`)
  - `extension/popup/popup.html`: Toolbar popup UI
  - `extension/popup/popup.js`: Popup event listener communicating with background service worker
  - `docs/chrome-extension.md`: Extension installation and user guide
- **Priority & Complexity:** `P0` | **Story Points:** `5`

---

### US-EXT-02: Embedded DevTools Panel Capture & Real-Time HAR 1.2 Serialization

- **Story ID:** `US-EXT-02`
- **Persona:** Full-Stack Developer (`P-FULL`), QA Automation Engineer (`P-QA`)
- **Agile Statement:**
  > As a **Developer who lives inside Chrome DevTools (F12)**,  
  > I want a **dedicated Analysor tab inside the Chrome DevTools panel with live request logging and instant HAR 1.2 export**,  
  > so that **I can capture and export sessions seamlessly alongside my standard debugging workflow.**
- **Context & Business Rationale:**
  While the toolbar popup is ideal for casual testing, engineers debugging deep front-end issues are already inside DevTools (`F12`). Chrome's native "Export HAR" button is hidden behind right-click context menus and often misses response bodies for failed requests. A dedicated Analysor DevTools panel provides an integrated recording UI with live telemetry and guaranteed full-body capture.
- **Acceptance Criteria (Gherkin BDD):**
  - **Scenario 1: Recording via DevTools Panel**
    ```gherkin
    Given Chrome DevTools open (`F12`)
    When the developer clicks on the "Analysor" tab in the top tab bar
    And clicks "Record"
    Then network traffic is logged into a real-time list inside the panel
    When the developer clicks "Export HAR"
    Then a properly structured HAR 1.2 archive is assembled with creator `Analysor Chrome Extension` and downloaded
    ```
  - **Scenario 2: Automatic Request Body Retrieval via CDP**
    ```gherkin
    Given an API response with a JSON payload
    When the capture finishes
    Then `Network.getResponseBody` retrieves the full un-truncated text
    And encodes binary assets as base64 in `response.content.text` with `encoding: "base64"`
    And preserves status, headers, and timing breakdown
    ```
  - **Scenario 3: Direct Import into Analysor Workspace**
    ```gherkin
    Given the exported HAR file downloaded to `~/Downloads`
    When the developer imports it via `analysor import ~/Downloads/analysor-capture-*.har`
    Then the archive is immediately available in the CLI, Web UI, and MCP server
    ```
- **Technical & Architectural Mapping:**
  - `extension/devtools/devtools.html`: DevTools extension registrar
  - `extension/devtools/devtools.js`: `chrome.devtools.panels.create("Analysor", ...)`
  - `extension/devtools/panel.html`: Panel layout
  - `extension/devtools/panel.js`: Panel controller communicating with `background.js`
  - `extension/background.js`: `assembleHar()` and `buildHarEntry()` normalizing CDP network events into HAR 1.2 spec
- **Priority & Complexity:** `P1` | **Story Points:** `3`

---

## 3. Comprehensive Traceability & Story Points Estimation Matrix

The table below summarizes all 26 production-grade user stories, their primary personas, priority ratings, story points (Fibonacci), and primary architectural file mappings.

| Story ID | Epic | Title | Persona | Priority | Points | Primary Code / Tool Mappings |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `US-WEB-01` | Web UI | KPI Summary & Breakout Analysis | `P-PERF` | **P0** | 3 | `SummaryView.tsx`, `MetricCards.tsx`, `Breakout.tsx`, `stats.ts` |
| `US-WEB-02` | Web UI | Virtualized Requests Table & Filtering | `P-BACK` | **P0** | 5 | `RequestsView.tsx`, `FilterBar.tsx`, `stats.ts`, `@tanstack/react-virtual` |
| `US-WEB-03` | Web UI | Deep Entry Inspector & Timings | `P-FULL` | **P0** | 5 | `EntryDetail.tsx`, `tabs/*`, `TimingBar.tsx`, `har.ts` |
| `US-WEB-04` | Web UI | Multi-Format Body Viewer (JSON/HTML/Img) | `P-BACK` | **P1** | 3 | `BodyViewer.tsx`, `JsonTree.tsx`, `prettyHtml.ts`, `mime.ts` |
| `US-WEB-05` | Web UI | Snippet Generator (cURL/fetch/Python) | `P-BACK` | **P1** | 2 | `snippets.ts`, `export.ts`, `RequestsToolbar.tsx` |
| `US-WEB-06` | Web UI | Command Palette (`Cmd+K`) & Vim Keys | `P-FULL` | **P2** | 3 | `CommandPalette.tsx`, `useRequestShortcuts.ts`, `useFocusTrap.ts` |
| `US-WAT-01` | Waterfall | Phase Timing Waterfall Visualization | `P-PERF` | **P0** | 5 | `WaterfallView.tsx`, `waterfall.ts`, `timings.ts` |
| `US-WAT-02` | Waterfall | Dynamic Zoom, Pan & Fit-to-Capture | `P-PERF` | **P1** | 3 | `WaterfallView.tsx`, `computeTicks()`, `fitScale()` |
| `US-DIF-01` | Diff | Baseline vs Target Headline Deltas | `P-QA` | **P0** | 3 | `DiffView.tsx`, `diff.ts`, `format.ts`, `fileSlice.ts` |
| `US-DIF-02` | Diff | Granular Endpoint Regression Diff | `P-BACK` | **P1** | 5 | `DiffView.tsx` (`DiffRow`), `diffHars()`, `selectEntryInFile()` |
| `US-ROI-01` | ROI | 22-Second Bottleneck & Outlier Hunter | `P-BACK` | **P0** | 5 | `roi.ts` (`computeRoi`), `SummaryView.tsx`, CLI `roi.ts`, MCP `get_roi_analysis` |
| `US-ROI-02` | ROI | Payload Bloat & Compression Gaps | `P-PERF` | **P1** | 3 | `roi.ts` (`isTextMime`), `insights.ts`, `RequestsRow.tsx` |
| `US-ROI-03` | ROI | Executive ROI Report & Quick Wins | `P-PERF` | **P1** | 2 | `report.ts`, `generateExecutiveReportHtml()`, `quickWins` |
| `US-SEC-01` | Security | Automated Token & Secret Scanning | `P-SECOPS`| **P0** | 5 | `security/scanner.ts`, `patterns.ts`, `SecurityAuditModal.tsx`, CLI `scan.ts` |
| `US-SEC-02` | Security | 1-Click Sanitized HAR Redaction | `P-SECOPS`| **P0** | 3 | `security/redactor.ts`, `RedactionOptions.tsx`, `fileSlice.ts` |
| `US-OFF-01` | Persistence | IndexedDB Hydration & Web Worker Parse | `P-FULL` | **P0** | 5 | `storage.ts`, `parseWorker.ts`, `parseClient.ts`, `fileSlice.ts` |
| `US-OFF-02` | Persistence | Multi-Tab Archives & Decompress (.zip) | `P-QA` | **P1** | 3 | `FileTabs.tsx`, `decompress.ts` (`fflate`), `DevToolsModal.tsx` |
| `US-CLI-01` | CLI | Archive Ingestion & Indexing (`import/list`) | `P-QA` | **P0** | 2 | `cli/commands/import.ts`, `list.ts`, `cli/storage.ts` |
| `US-CLI-02` | CLI | Terminal Profiling (`summary`/`roi`) | `P-BACK` | **P0** | 3 | `cli/commands/summary.ts`, `roi.ts`, `formatters.ts` |
| `US-CLI-03` | CLI | CI/CD Quality Gating (`diff`/`scan` `--json`) | `P-SECOPS`| **P0** | 3 | `cli/commands/diff.ts`, `scan.ts`, `diff.ts`, `scanner.ts` |
| `US-CLI-04` | CLI | Headless-to-Visual Launch (`view`) | `P-FULL` | **P1** | 3 | `cli/commands/view.ts`, `cli/server.ts`, `App.tsx` |
| `US-MCP-01` | MCP | Stdio MCP Registration & Storage Tools | `P-AI` | **P0** | 3 | `bin/mcp.ts`, `src/mcp/server.ts` (`list_archives`, `import_archive`) |
| `US-MCP-02` | MCP | Token-Conscious Query & Entry Inspect | `P-AI` | **P0** | 5 | `src/mcp/server.ts` (`query_requests`, `inspect_request`, `get_archive_summary`) |
| `US-MCP-03` | MCP | AI Performance & Security Auditing | `P-AI` | **P0** | 5 | `src/mcp/server.ts` (`get_roi_analysis`, `compare_archives`, `security_scan`) |
| `US-EXT-01` | Extension | 1-Click Toolbar Recording with CDP | `P-FULL` | **P0** | 5 | `extension/background.js`, `manifest.json`, `popup/popup.js` |
| `US-EXT-02` | Extension | Embedded DevTools Panel Capture | `P-FULL` | **P1** | 3 | `extension/devtools/*`, `background.js` (`assembleHar`) |
| **Total** | **9 Epics** | **26 Production User Stories** | — | — | **96 Points** | **Full System Coverage Across All 4 Primary Interfaces** |

---

## 4. Verification & Implementation Guidelines

1. **Behavioral Consistency:** All user stories in this specification map directly to tested routines in `tests/` (`smoke-test.cjs`, `smoke-multi.cjs`, `cli-smoke.ts`, `mcp-smoke.ts`, `cli-full-qa.ts`, and `mcp-full-qa.ts`).
2. **Zero-Hex Styling Constraint:** Any front-end UI enhancements implementing these user stories must adhere strictly to the design token requirements outlined in [CONTRIBUTING.md](./CONTRIBUTING.md) and [src/theme.md](./src/theme.md), utilizing HSL CSS variables (`--color-surface`, `--color-text`, `--color-accent`) with zero hardcoded hex literals.
3. **Data Privacy Guarantee:** All parsing and storage remain strictly client-side. Web Worker parsing, IndexedDB persistence, and CLI commands operate completely offline with no third-party telemetry or cloud dependencies.
