# ADR 0007: Smart Dev-Noise Filtering & Non-Destructive Origin Awareness

## Status
Accepted

## Context
When developers record network captures during local development (Vite, Next.js, Webpack, Turbopack), captures contain non-production artifacts:
1. Long-lived WebSockets / HMR connections (`ws://localhost:5173/`, `/_next/webpack-hmr`) that stay open for the entire capture session (30s–60s+).
2. Uncompressed local text modules (>10KB) served without gzip/brotli because local dev servers prioritize fast builds over compression.
3. Heavy `.map` source maps and browser extension requests (`chrome-extension://`).
4. Outlier background daemons (e.g., Redis/Postgres/microservice metrics on port 8080/9090).

When fed into performance engines, these dev artifacts previously caused:
- Performance scores plummeting to 10/100 due to false positive high TTFB penalties and missing compression penalties.
- WebSockets erroneously ranked as "#1 Critical Backend Bottleneck" in ROI mode with 100/100 scores.
- Waterfall timelines stretched to minutes, collapsing actual app requests into microscopic widths.

## Decision
1. **Preserve Raw Capture Fidelity (Non-Destructive)**:
   - Capture all network activity in full fidelity without discarding requests during recording or ingest.
2. **Analysis-Layer Classification**:
   - Classify entries into `DEV_TOOLING`, `BROWSER_NOISE`, `UNRELATED_LOOPBACK`, or `CLEAN` via `src/shared/lib/noise-filter.ts`.
   - Automatically detect the `PrimaryOrigin` from the first navigation document to distinguish legitimate local app endpoints (e.g. `http://localhost:3000/api`) from unrelated background port daemons.
   - A local frontend usually calls an API on another port (e.g. `:3000` → `:5000`). Such a request is `CLEAN` when its `Origin`, `Referer` or initiator is the Primary Origin's loopback port; background daemons carry none of these and stay `UNRELATED_LOOPBACK`.
3. **Default Filtering with User Control**:
   - By default, filter out dev noise from Performance Scores, ROI calculations, Waterfalls, Requests views, and the MCP `query_requests` tool, so every surface reports the same totals.
   - Present a visible `NoiseNoticeBanner` informing the user what was excluded and providing a 1-click toggle to inspect raw unfiltered traffic.
4. **Scoring Exceptions for Localhost & Streaming**:
   - WebSockets (status 101, `ws:`, `wss:`) are exempt from TTFB and latency penalties.
   - Uncompressed assets on loopback hosts are downgraded to `info` severity to prevent false score penalties.

## Consequences
- Clean, production-representative benchmarks even when developing on `localhost`.
- Developers debugging compiler/HMR internals can still toggle noise back on with a single click.
- Full compatibility across Web UI, Standalone CLI (`--include-noise`), and MCP Server (`excludeNoise: boolean`).
