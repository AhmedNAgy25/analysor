# Feature: Waterfall

## What Is It
Renders an interactive timeline waterfall showing the cascade, concurrency, and phase breakdowns (DNS, SSL, connect, send, TTFB wait, receive) for all HTTP transactions.

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["Active HAR entries<br/>(from Ingest / store)"] --> B["timelineSpan(rows)"]
    B --> C["computeTicks() & fitScale()"]
    C --> D["Virtualizer (TanStack Virtual)"]
    D --> E["WaterfallView (SVG / Canvas / Rows)"]
    E -->|"User clicks row"| F["selectEntry(entry)"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/waterfall.ts` | Scaling, ticks, timeline range and row order (start time, total time, wait) | `timelineSpan()`, `computeTicks()`, `fitScale()`, `niceStep()`, `timelineWidth()`, `sortRows()`, `WATERFALL_SORTS` |
| `lib/timings.ts` | Timing segments metadata & colors | `TIMING_SEGMENTS`, `TimingKey` |
| `components/TimingLegend.tsx` | Names the color of each timing phase | `TimingLegend` |
| `components/WaterfallView.tsx` | Virtualized waterfall timeline view | `WaterfallView` |

## How to Use

### Public API (via `index.ts`)
```ts
import { WaterfallView, TIMING_SEGMENTS, timelineSpan } from '@/features/waterfall'
```

### UI Routes / Commands
- **Web GUI**: Navigated via tab `#waterfall`
- **MCP**: `analyze_waterfall` tool evaluates waterfall cascades and performance scores

## Constraints
- Must use TanStack Virtual for high performance when rendering >1,000 requests.
- Zero raw hex colors (must use Tailwind semantic classes or CSS custom property tokens).
