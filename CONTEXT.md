# Analysor Domain Context & Glossary

Analysor is a privacy-first, offline HTTP Archive (`.har`) intelligence platform with a Web GUI, a standalone CLI, an MCP server, and a Chrome Extension.

---

## Canonical Glossary

| Term | Definition |
|:---|:---|
| **Archive** | A persisted `.har` capture stored locally (IndexedDB in browser; `.analysor/archives/` under the current working directory for CLI & MCP). Disambiguated from an ephemeral upload ("file") vs persisted record ("archive"). |
| **Entry** | A single HTTP request/response transaction (`NormalizedEntry`) within an archive, with parsed timing waterfalls, headers, cookies, and payloads. |
| **Finding** | A security audit detection (`SecurityFinding`) identifying a credential, secret, API key, or JWT leaked in an entry. |
| **Capture** | The recording of live browser network activity via the Chrome Extension or DevTools. |
| **Ingest** | The pipeline from file drop/upload → parse → normalize → validate → store. |
| **ROI Target** | A high-impact performance bottleneck (`RoiTarget`) prioritized by latency impact, payload size, uncompressed assets, or cache deficiency. |
| **Feature (Architectural)** | A self-contained vertical slice in `src/features/<name>` that owns UI components, domain logic (`lib/`), state (`state/`), and a public API barrel (`index.ts`). |
| **Adapter** | A headless surface (`src/adapters/cli`, `src/adapters/mcp`) that exposes feature domain logic over a specific transport (CLI command line, stdio JSON-RPC 2.0). |
| **Shared Kernel** | Foundational cross-cutting utilities, types, and presentation primitives in `src/shared/` that contain no business logic. |
| **Zero-Hex Rule** | Strict UI standard prohibiting raw hex colors outside `src/index.css`, enforcing semantic Tailwind design tokens. |
| **Dev Noise** | Non-production artifacts (WebSockets, Vite/Next.js/Webpack HMR, source maps, browser extension traffic, loopback requests on a port other than the Primary Origin's that the app did not make itself) filtered out of benchmarks by default to preserve production fidelity (ADR 0007). |
| **Primary Origin** | The host and port of the initial capture navigation, used to separate genuine local app requests from unrelated background loopback daemons. |
