# ADR 0001: Feature-Based Clean Architecture Migration

## Status
Accepted

## Context
Analysor previously organized code by technical layer (`src/components/pages/`, `src/components/shared/`, `src/components/shell/`, `src/lib/`, `src/hooks/`, `src/store/slices/`, `src/cli/`, `src/mcp/`). As the project expanded with complex features (Waterfall, ROI insights, Diff comparison, Security scanning, Ingest worker pipelines), this layer-based layout created high coupling across distant folders and obscured feature boundaries.

## Decision
Migrate the codebase into a feature-based clean architecture:
1. **Vertical Feature Slices** (`src/features/<feature>/`):
   - `shell/`: Application chrome, router, file navigation tabs, onboarding modals, status bar.
   - `requests/`: Filterable, virtualized request table, column customization, keyboard navigation, request filtering.
   - `waterfall/`: Timeline cascade visualization and phase timings.
   - `summary/`: Statistical aggregations, bottleneck ROI analysis, insight panels, executive reports.
   - `compare/`: Side-by-side archive diffing and regression detection.
   - `detail/`: Deep inspector tabs, payload viewer, code snippets, cURL export.
   - `security/`: Secret token scanning, pattern matching, sanitization, and audit modal.
   - `ingest/`: Archive loading, Web Worker parsing, storage manager, diagnostics, export.

2. **Shared Kernel** (`src/shared/`):
   - Contains only cross-cutting utilities (`format`, `url`, `mime`, `filter`, `theme`, `colors`, `cx`, etc.), reusable UI primitives (`ui`, `icons`, `badges`, `RowList`, `TimingBar`, etc.), and canonical HAR types.
   - No business logic or state slice belongs in `shared/`.

3. **Public API Barrels**:
   - Cross-feature dependencies MUST import from the feature's top-level barrel (`src/features/<name>`), never reaching into internal paths (`src/features/<name>/components/...` or `lib/...`).

## Consequences
- Single-responsibility domains with localized components, hooks, domain functions, and tests.
- Clear import boundaries preventing accidental circular coupling.
- Per-feature README files documenting data flow and public APIs.
