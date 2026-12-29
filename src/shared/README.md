# Shared Kernel (`src/shared`)

The Shared Kernel provides cross-cutting, domain-agnostic utilities, canonical HAR types, and reusable UI presentation components.

## Rules & Constraints
1. **Zero Domain Logic**: No business rules, scoring engines, or state slices.
2. **High Reuse**: Modules here must be consumed across multiple features or adapters.
3. **Zero-Hex Rule**: All UI primitives in `src/shared/ui` must use Tailwind semantic classes.
4. **Node vs Browser Boundary**: Pure utilities (`format`, `url`, `mime`, `filter`) are universal and must not import browser globals (`window`, `document`, `localStorage`).

## Subdirectories
- `types/`: Canonical HAR specification types (`har.ts`).
- `lib/`: Universal and browser helper utilities.
  - Universal: `format.ts` (`formatBytes`, `formatMs`, `escapeHtml`, `formatLimit`, ...), `url.ts` (`splitUrl`; the scheme is stored without a trailing colon), `mime.ts`, `filter.ts` (`FilterState`, `DEFAULT_FILTER`, `filterEntries`, `entryMatcher`; the `http`/`https` protocol filter compares against the colon-less scheme), `noise-filter.ts` (`classifyEntry`, `filterNoise`, `detectPrimaryOrigin`, `countNoiseByType`; see ADR 0007; not re-exported from the barrel, import it by path), `cx.ts`, `colors.ts`.
  - Browser-only: `theme.ts`, `toast.ts` (`showToast`, `useToastStore`), `preferences.ts` (localStorage), `announce.ts`, `useFocusTrap.ts`.
- `ui/`: Reusable presentation primitives: `ui.tsx` (`CopyButton`, `KVPairs`, `StatCard`, `Empty`), `icons.tsx`, `badges.tsx`, `TimingBar.tsx`, `RowList.tsx`, `Select.tsx`, `ConfirmDialog.tsx`, `LoadingOverlay.tsx`, `Toast.tsx`.
