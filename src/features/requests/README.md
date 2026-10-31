# Feature: Requests Explorer

## What Is It
High-performance tabular and card-based HTTP transaction explorer with real-time text/regex search, status/method/type/domain filters, customizable resizable columns, keyboard navigation (j/k/arrow navigation), and virtualized scrolling for smooth 60fps rendering over large archives.

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["Active HAR Entries<br/>(from Ingest / store)"] --> B["filterEntries(entries, filter)"]
    B --> C["sortEntries(filtered, sort)"]
    C --> D["Virtualizer (TanStack Virtual)"]
    D --> E["RequestsRow / RequestCard (UI)"]
    E -->|"Click / Keyboard"| F["toggleExpand() / openEntry()"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/requests.ts` | Multi-key sorting and grid layout definitions | `sortEntries()`, `REQUESTS_COLUMNS`, `SortKey` |
| `lib/columns.ts` | Column widths, min-widths, and grid CSS template builder | `COLUMNS`, `buildGridTemplate()`, `ColumnDef` |
| `state/filterSlice.ts` | Zustand slice for filter criteria, sorting, selection, and cursor | `createFilterSlice()` |
| `hooks/useRequestShortcuts.ts` | Keyboard navigation hook (J/K/Enter/Esc/Arrows) | `useRequestShortcuts()` |
| `components/RequestsView.tsx` | Virtualized requests table container | `RequestsView` |
| `components/RequestsRow.tsx` | Table row component with lazy drawer expansion | `RequestsRow` |
| `components/RequestCard.tsx` | Mobile-responsive card view for entries | `RequestCard` |
| `components/RequestsHeader.tsx` / `RequestsToolbar.tsx` | Column header row and toolbar above the table | `RequestsHeader`, `RequestsToolbar` |
| `components/FilterBar.tsx` | Unified search, category pills, and numeric filter bar; its "Export Filtered HAR (N)" button exports exactly the filtered rows (N = row count) via `exportFilteredHar()` | `FilterBar` |
| `components/filter/*` | Filter bar sections | `PresetPills`, `SelectFilters`, `NumericFilters`, `ToggleFilters` |
| `components/ColumnConfig.tsx` | Column visibility and width reset dropdown | `ColumnConfig` |

### Store Shape
Owns `filterSlice` composed into the unified store:
- **State**: `filter: FilterState`, `sort: SortState`, `roiMode: boolean`, `filterDevNoise: boolean`, `expanded: Set<number>`, `cursor: number | null`
- **Actions**: `setFilter()`, `setSort()`, `setRoiMode()`, `toggleExpand()`, `openEntry()`, `collapseAll()`

## How to Use

### Public API (via `index.ts`)
```ts
import { RequestsView, sortEntries, createFilterSlice } from '@/features/requests'
```

### UI Routes / Commands
- **Web GUI**: Tab `#requests`
- **MCP**: `query_requests` tool filters and queries requests matching conditions

## Constraints
- Rendering must be virtualized (`@tanstack/react-virtual`) to support captures with >10,000 requests.
- Row expansions must animate smoothly without layout thrashing.
- Zero raw hex colors.
