# Feature: Entry Detail

## What Is It
Deep HTTP transaction inspector providing tabbed inspection of request headers, response headers, query parameters, cookies, payloads, formatted JSON tree, formatted HTML preview, timing waterfall breakdown, WebSocket frames, and code snippet generation (cURL, fetch, Python).

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["Selected NormalizedEntry<br/>(from Requests / store)"] --> B["EntryDetail (Tab Switcher)"]
    B --> C["OverviewTab (TimingBar + Metas)"]
    B --> D["RequestTab / ResponseTab (Headers & Cookies)"]
    B --> E["BodyViewer (Text / Image / JsonTree / prettyHtml)"]
    B --> F["WebSocketTab (Frame viewer)"]
    B --> G["Snippets (buildCurl, buildFetch, buildPython)"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `components/EntryDetail.tsx` | Main inspector drawer and tab container | `EntryDetail` |
| `components/BodyViewer.tsx` | Payload previewer for JSON, HTML, images, and text | `BodyViewer` |
| `components/JsonTree.tsx` | Interactive folding JSON tree viewer | `JsonTree` |
| `components/tabs/*` | Individual inspector tabs (not re-exported from the barrel) | `OverviewTab`, `RequestTab`, `ResponseTab`, `CacheTab`, `WebSocketTab`, plus `WebSocketFrameTable`, `WebSocketFrameViewer`, and `Shared.tsx` (`SectionTitle`) |
| `lib/snippets.ts` | Code snippet generators for cURL, fetch, and Python | `buildCurl()`, `buildFetchSnippet()`, `buildPythonSnippet()` |
| `lib/curl.ts` | Standalone cURL builder (not re-exported from the barrel; `buildCurl` is exported via `snippets.ts`) | `buildCurl()` |
| `lib/prettyHtml.ts` | Formatter for raw HTML responses | `prettyHtml()` |
| `lib/websocket.ts` | WebSocket frame helpers | `getOpcodeLabel()`, `formatFrameTime()` |

## How to Use

### Public API (via `index.ts`)
```ts
import { EntryDetail, buildCurl, buildFetchSnippet, buildPythonSnippet } from '@/features/detail'
```

### UI Routes / Commands
- **Web GUI**: Opened upon selecting any request row in the Requests table
- **MCP**: `inspect_request` tool returns entry headers, payload snippets, and timings

## Constraints
- JSON tree parsing must respect `MAX_TREE_DEPTH` (25) and `MAX_TREE_NODES` (2000) to prevent UI thread lockup.
- Raw HTML rendering must be safely encoded or sanitized (no arbitrary unsanitized innerHTML).
- Zero raw hex colors (Tailwind semantic tokens only).
