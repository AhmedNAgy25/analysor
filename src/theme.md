# Design System Governance & Theme Token Specification

This document codifies the design system architecture, color token registry, component primitive rules, and automated governance mechanisms for the HAR Visualizer application.

---

## 1. Zero-Hex Rule & Dual-Palette System

All colors in the application are strictly tokenized. **No raw hex values (e.g. `#1e293b`) are permitted anywhere outside of `src/index.css`.**

Automated verification is enforced via `npm run check:theme` (`tests/check-tokens.cjs`).

### Dual-Palette CSS Variables

The app supports a dual-palette light/dark mode system driven by CSS variables:
1. `:root` contains the light mode palette (default).
2. `.dark` contains the dark mode overrides.
3. `@theme` registers Tailwind tokens mapping to these CSS variables (`var(--color-bg)`).

### Semantic Color Tokens (`@theme` block in `src/index.css`)

| Category | Tailwind Token | CSS Variable | Purpose / Visual Context |
| :--- | :--- | :--- | :--- |
| **Surfaces** | `bg-surface` | `var(--color-surface)` | Base app background `#0f172a` |
| | `bg-surface-2` | `var(--color-surface-2)` | Subtly elevated cards & header `#1e293b` |
| | `bg-surface-3` | `var(--color-surface-3)` | Interactive hover & active items `#334155` |
| **Borders** | `border-border` | `var(--color-border)` | Standard divider lines `#334155` |
| | `border-border-2` | `var(--color-border-2)` | Accentuated borders & scrollbars `#475569` |
| **Typography** | `text-text` | `var(--color-text)` | Primary body text `#f8fafc` |
| | `text-text-dim` | `var(--color-text-dim)` | Secondary metadata text `#94a3b8` |
| | `text-text-faint` | `var(--color-text-faint)` | Muted timestamps & captions `#64748b` |
| **Accents** | `text-accent` | `var(--color-accent)` | Primary brand/focus color `#38bdf8` |
| | `bg-accent-dim` | `var(--color-accent-dim)` | Subtle accent backgrounds `#0284c7` |
| **Statuses** | `text-ok` / `bg-ok-bg` | `var(--color-ok)` / `var(--color-ok-bg)` | 2xx Success (Green `#22c55e`) |
| | `text-warn` / `bg-warn-bg` | `var(--color-warn)` / `var(--color-warn-bg)` | 4xx Warnings (Yellow `#eab308`) |
| | `text-err` / `bg-err-bg` | `var(--color-err)` / `var(--color-err-bg)` | 5xx Errors / Failures (Red `#ef4444`) |
| | `text-cyan` / `bg-cyan-bg` | `var(--color-cyan)` / `var(--color-cyan-bg)` | 3xx Redirects (Cyan `#06b6d4`) |
| | `text-purple` / `bg-purple-bg` | `var(--color-purple)` / `var(--color-purple-bg)` | POST / Mutations (Purple `#a855f7`) |
| **Timings** | `bg-timing-blocked` | `var(--color-timing-blocked)` | Queueing / Stalled phase `#64748b` |
| | `bg-timing-dns` | `var(--color-timing-dns)` | DNS Resolution phase `#a855f7` |
| | `bg-timing-connect` | `var(--color-timing-connect)` | TCP Connect phase `#f97316` |
| | `bg-timing-ssl` | `var(--color-timing-ssl)` | TLS/SSL Handshake phase `#eab308` |
| | `bg-timing-send` | `var(--color-timing-send)` | HTTP Send phase `#06b6d4` |
| | `bg-timing-wait` | `var(--color-timing-wait)` | TTFB / Server Wait phase `#38bdf8` |
| | `bg-timing-receive` | `var(--color-timing-receive)` | Content Download phase `#22c55e` |

---

## 2. Reusable Component Primitives

Repeated UI component patterns are standardized in `src/index.css` under `@layer components`:

```css
@layer components {
  .btn-sm {
    @apply rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-text-dim hover:bg-surface-3 hover:text-text transition-colors;
  }
  .btn-sm-accent {
    @apply rounded border border-accent-dim/50 bg-surface px-1.5 py-0.5 text-[10.5px] text-accent hover:bg-surface-3;
  }
  .field {
    @apply rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-dim outline-none focus:border-accent;
  }
}
```

---

## 3. Shared Component Governance Rules

Shared components located in `src/components/shared/` (`RowList`, `UploadButton`, `badges`, `ui`, `JsonTree`, `TimingBar`) must strictly adhere to the following architecture:

1. **Zero Direct Store Imports**: Shared UI components must NEVER import `useStore` or store actions from `src/store.ts`.
2. **Props-Driven Action Handlers**: Interaction logic must be passed in via props (e.g. `onSelect`, `onHover`).
3. **Pure Presentation**: Shared UI components take data structures (`NormalizedEntry[]`, `HarFile`, etc.) and render markup using tokenized classes.

---

## 4. Typography & Fonts

The application uses self-hosted fonts for privacy and offline support:
- **Inter** (`--font-sans`): Used for all UI text, labels, and standard typography.
- **JetBrains Mono** (`--font-mono`): Used for code blocks, URLs, HTTP headers, and data grids.

Font files are served from `public/fonts/` and registered via `@font-face` in `src/index.css`.

---

## 5. Preferences & State Persistence

User preferences (theme, last active tab, sorting choices) are persisted to `localStorage`.
- **Theme Preferences**: Handled by `src/lib/theme.ts` which runs before React mounts to prevent unstyled flashes. Supports `light`, `dark`, and `system` modes.
- **UI Preferences**: Handled by `src/lib/preferences.ts` and synced with the Zustand store.

---

## 6. Page & Layout Directory Structure

Components are strictly segregated into three architectural tiers:

```
src/components/
├── shell/                 App-level layout containers (Header, Tabs, StatusBar, DropZone)
├── shared/                Reusable UI kit — 100% props-driven, store-free
└── pages/                 Feature view containers
    ├── summary/           Summary metrics & breakouts
    ├── requests/          Virtualized request list & filter toolbar
    ├── detail/            Entry inspector (headers, payload, body)
    ├── waterfall/         Sequential timeline waterfall
    └── diff/              Side-by-side capture comparison
```

---

## 7. Automated Verification

To check theme compliance and full project integrity:

```bash
# Check zero-raw-hex rule:
npm run check:theme

# Full validation pipeline:
npm run check:theme && npm run lint && npm run build && npm run test:unit
```
