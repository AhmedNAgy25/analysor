# Feature: Summary & Insights

## What Is It
High-level analytical dashboard aggregating key performance metrics (latency percentiles, transfer sizes, status code distributions, MIME breakdowns), identifying high-ROI optimization targets, running automated performance audits, and exporting executive HTML performance reports.

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["NormalizedHar (Active Archive)"] --> B["computeStats(har)"]
    A --> C["computeRoi(har)"]
    A --> D["analyzeHarPerformance(entries)"]
    B --> E["MetricCards & Breakout"]
    C --> F["ROI Targets Table"]
    D --> G["Performance Insights Score"]
    E & F & G --> H["generateExecutiveReportHtml()"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/stats.ts` | Statistical aggregation, percentiles, and group distributions. `okCount` counts 2xx responses without a network error, so a 2xx that ended in e.g. `net::ERR_ABORTED` counts as failed only, so the OK and failed counts never overlap. Also re-exports `filterEntries`, `DEFAULT_FILTER`, `FilterState` from shared | `computeStats()`, `Stats`, `Bucket` |
| `lib/roi.ts` | Bottleneck scoring engine ranking highest-leverage fixes | `computeRoi()`, `RoiTarget`, `RoiCategory` |
| `lib/insights.ts` | Performance heuristics (slow DNS, TTFB, uncompressed, etc.) | `analyzeHarPerformance()`, `PerformanceInsightResult` |
| `lib/report.ts` | Self-contained executive HTML report generator | `generateExecutiveReportHtml()`, `downloadExecutiveReport()`, `sanitizeReportFilename()` |
| `components/SummaryView.tsx` | Main summary dashboard view with noise filtering | `SummaryView` |
| `components/NoiseNoticeBanner.tsx` | Notice banner with 1-click toggle between filtered and raw mode | `NoiseNoticeBanner` |
| `components/MetricCards.tsx` | Overview stat cards (Requests, Bytes, Latency, Failed) | `MetricCards` |
| `components/Breakout.tsx` | Horizontal category and distribution breakdown bars | `Breakout` |
| `components/ComparePanel.tsx` | Comparative metrics panel for dual-file analysis | `ComparePanel` |

## How to Use

### Public API (via `index.ts`)
```ts
// Universal analysis functions (CLI, MCP, browser)
import { computeStats, computeRoi, analyzeHarPerformance } from '@/features/summary'

// UI component (browser only)
import { SummaryView } from '@/features/summary'
```

### UI Routes / Commands
- **Web GUI**: Default view `#summary`
- **CLI**:
  - `analysor summary <archive> [--json]`
  - `analysor roi <archive> [--top 5] [--json]`
- **MCP**:
  - `get_archive_summary`
  - `get_roi_analysis`

## Constraints
- Domain logic (`stats.ts`, `roi.ts`, `insights.ts`) must remain pure functions without browser or DOM dependencies.
- `report.ts` is browser-only due to blob download actions; its HTML generator is pure string templating.
