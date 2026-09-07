# ADR 0003: Stats & Filter Boundary Separation

## Status
Accepted

## Context
Previously, `src/lib/stats.ts` bundled both entry filtering structures (`FilterState`, `DEFAULT_FILTER`, `filterEntries`) and statistical calculation logic (`computeStats`, `Stats`, `Bucket`).
This resulted in Requests (`filterSlice`) and Ingest (`fileSlice`) importing from `stats.ts`, which conceptually belongs to Summary metrics and aggregation. If `stats.ts` were placed in `features/summary/lib/`, Requests and Ingest would depend on Summary, creating an architectural dependency inversion problem.

## Decision
Split `src/lib/stats.ts` into two distinct modules:
1. `src/shared/lib/filter.ts`:
   - Contains `FilterState`, `DEFAULT_FILTER`, and pure entry filtering functions (`filterEntries`).
   - Sits in the Shared Kernel, consumable by Requests, Ingest, MCP tools, and Summary.
2. `src/features/summary/lib/stats.ts`:
   - Contains `computeStats`, `Stats`, `Bucket`, percentile distributions, and timing breakdowns.
   - Sits in the Summary domain lib.

## Consequences
- Clean dependency direction: Requests and Ingest depend only on `shared/lib/filter.ts`.
- Summary owns all statistical aggregation and reporting.
- Eliminates any circular or downward dependencies between Summary and Requests.
