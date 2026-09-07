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
| `lib/diff.ts` | Diffing algorithm comparing entries by method + full URL | `diffHars()`, `DiffResult`, `DiffEntry` |
| `components/DiffView.tsx` | Side-by-side comparison UI with delta filters | `DiffView` |

## How to Use

### Public API (via `index.ts`)
```ts
// Universal diff algorithm (Node CLI, MCP, browser)
import { diffHars, type DiffResult, type DiffEntry } from '@/features/compare'

// UI component (browser only)
import { DiffView } from '@/features/compare'
```

### UI Routes / Commands
- **Web GUI**: Navigated via tab `#diff`
- **CLI**: `analysor diff <base> <target> [--json]`
- **MCP**: `compare_archives` tool calculates request count, transfer size, and latency deltas

## Constraints
- Pure diff algorithm must remain universal and deterministic (no browser APIs in `lib/diff.ts`).
