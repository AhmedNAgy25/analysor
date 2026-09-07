# ADR 0002: Central Store Composition with Feature-Owned Slices

## Status
Accepted

## Context
Analysor uses Zustand for client-side state management, currently split into `fileSlice`, `filterSlice`, and `uiSlice`. These slices have several intentional cross-slice coupling points:
- `fileSlice.setActive` resets filter state by invoking `filterSlice.setFilter(DEFAULT_FILTER)`.
- `filterSlice.selectEntryInFile` activates a file via `fileSlice.setActive`.
- `filterSlice.jumpToFilter` switches UI tabs via `uiSlice.setTab`.
- `uiSlice.initPreferences` restores persisted sort preferences into `filterSlice`.

Splitting into fully independent Zustand stores would require external event busses or synchronization effects, complicating state flows and risking desynchronization.

## Decision
Retain a single unified Zustand store composed at `src/store/index.ts`, while physically moving slice definitions into their owning features:
- `src/features/ingest/state/fileSlice.ts`
- `src/features/requests/state/filterSlice.ts`
- `src/features/shell/state/uiSlice.ts`

Cross-slice actions continue to access peers safely via `get()` in the unified `StoreState`.

## Consequences
- High-performance, zero-latency atomic state updates remain intact.
- Physical slice ownership aligns with domain features.
- Cross-slice interactions remain explicit and documented.
