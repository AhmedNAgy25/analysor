# Feature: Compare (Diff)

## What Is It
Performs side-by-side comparative analysis of two HAR captures (baseline vs target) to surface performance regressions, added/removed endpoints, response time deltas, and payload variations.

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["Base HAR + Target HAR<br/>(from Ingest / store)"] --> B["diffHars(base, target)"]
    B --> C["DiffResult<br/>{added, removed, changed}"]
    C --> D["DiffView (UI)"]
    D -->|"Select request"| E["selectEntryInFile()"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/diff.ts` | Diffing algorithm: matches entries by method + URL (cache-busters removed), reports only meaningful changes | `diffHars()`, `diffMatchKey()`, `isMeaningfulChange()`, `CHANGE_THRESHOLDS`, `diffRowKey()`, `DiffResult`, `DiffEntry` |
| `components/DiffView.tsx` | Diff tab container (filters, stat cards, row list) | `DiffView` |
| `components/DiffFilterBar.tsx` | Filter controls for the diff rows | `DiffFilterBar` |
| `components/DiffStatCards.tsx` | Added / removed / changed summary cards | `DiffStatCards` |
| `components/DiffRow.tsx` | Single diff row with deltas | `DiffRow` |

### Matching & Change Rules (`lib/diff.ts`)
- **Match key** (`diffMatchKey`): `METHOD origin+path` plus the query string with volatile cache-buster parameters removed. The `VOLATILE_PARAMS` list (compared case-insensitively) is `_rsc`, `_`, `_t`, `_ts`, `cb`, `cachebust`, `cachebuster`, `cache_buster`, `nocache`, `rnd`, `rand`, `timestamp`. Other parameters keep their order.
- **"Changed"** (`isMeaningfulChange`): a matched pair is reported only if the status differs, or time shifts by at least `CHANGE_THRESHOLDS.timeMs` (100 ms) **and** `timeRatio` (25%), or size shifts by at least `bytes` (512 B) **and** `bytesRatio` (10%).
- **Row keys** (`diffRowKey`): unique React key per diff row.

## How to Use

### Public API (via `index.ts`)
```ts
// Universal diff algorithm (Node CLI, MCP, browser)
import { diffHars, diffMatchKey, isMeaningfulChange, CHANGE_THRESHOLDS, diffRowKey, type DiffResult, type DiffEntry } from '@/features/compare'

// UI component (browser only)
import { DiffView } from '@/features/compare'
```

### UI Routes / Commands
- **Web GUI**: Navigated via tab `#diff`
- **CLI**: `analysor diff <base> <target> [--json]`
- **MCP**: `compare_archives` tool calculates request count, transfer size, and latency deltas

## Constraints
- Pure diff algorithm must remain universal and deterministic (no browser APIs in `lib/diff.ts`).
