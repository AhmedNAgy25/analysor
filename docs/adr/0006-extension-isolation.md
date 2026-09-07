# ADR 0006: Chrome Extension Isolation & Zero-Dependency Strategy

## Status
Accepted

## Context
The Chrome Extension in `extension/` captures network activity using DevTools Network APIs and Chrome background scripts. It is implemented as pure, zero-dependency browser JavaScript (`background.js`, `manifest.json`, `devtools/`, `popup/`).

## Decision
Keep the Chrome Extension completely isolated from the `src/` compilation graph.
- The extension does not import from `src/` and does not rely on build tooling (Vite/TypeScript).
- This avoids complex multi-target packaging or bundling constraints.
- Future shared logic (such as HAR assembly) can be extracted into an independent ESM package if needed, but for now extension isolation is strictly preserved.

## Consequences
- Zero risk of extension regressions during the `src/` architectural migration.
- Instant extension reloading in Chrome without recompilation steps.
