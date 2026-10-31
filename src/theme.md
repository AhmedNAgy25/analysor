# Design System Governance & Theme Token Specification

This document codifies the design system architecture, color token registry, component primitive rules, and automated governance mechanisms for the HAR Visualizer application.

---

## 1. Zero-Hex Rule & Dual-Palette System

All colors in the application are strictly tokenized. **No raw hex values (e.g. `#1e293b`) are permitted anywhere outside of `src/index.css`.**

Automated verification is enforced via `npm run check:theme` (`tests/check-tokens.cjs`), which scans every file under `src/` except `src/index.css` and `.md` files for hex literals.

### Dual-Palette CSS Variables

The app supports a dual-palette light/dark mode system driven by CSS variables:
1. `:root` contains the light mode palette (default).
2. `.dark` contains the dark mode overrides.
3. `@theme` registers Tailwind tokens mapping to these CSS variables (`var(--color-bg)`).

### Semantic Color Tokens (`:root` / `.dark` / `@theme` blocks in `src/index.css`)

Each token is defined twice (light in `:root`, dark in `.dark`) and mapped into Tailwind by the `@theme` block, giving classes such as `bg-surface`, `text-ok`, `bg-ok-bg`. Values below are light / dark.

| Category | Tailwind Token | CSS Variable | Light / Dark | Purpose / Visual Context |
| :--- | :--- | :--- | :--- | :--- |
| **Surfaces** | `bg-bg` | `--color-bg` | `#f6f8fa` / `#0d1117` | Page background |
| | `bg-surface` | `--color-surface` | `#ffffff` / `#151b23` | Base panels |
| | `bg-surface-2` | `--color-surface-2` | `#f0f3f6` / `#1c232d` | Elevated cards & header |
| | `bg-surface-3` | `--color-surface-3` | `#e5e9ed` / `#232c38` | Hover & active items |
| **Borders** | `border-border` | `--color-border` | `#d1d9e0` / `#2b3646` | Standard dividers |
| | `border-border-2` | `--color-border-2` | `#bbc3cc` / `#3a4656` | Accentuated borders |
| **Typography** | `text-text` | `--color-text` | `#1f2328` / `#d6dde6` | Primary text |
| | `text-text-dim` | `--color-text-dim` | `#59636e` / `#9ba8b8` | Secondary text |
| | `text-text-faint` | `--color-text-faint` | `#636d7a` / `#8793a3` | Muted captions |
| **Accents** | `text-accent` / `bg-accent-bg` | `--color-accent` / `--color-accent-bg` | `#0969da` / `#58a6ff`; bg `#ddf4ff` / `#1b2d4e` | Brand/focus color, JSON/script types |
| | `bg-accent-dim` | `--color-accent-dim` | `#0550ae` / `#1f6feb` | Subtle accent fills and borders |
| **Statuses** | `text-ok` / `bg-ok-bg` | `--color-ok` / `--color-ok-bg` | `#1a7f37` / `#3fb950`; bg `#dafbe1` / `#0d3a2e` | 2xx success |
| | `text-warn` / `bg-warn-bg` | `--color-warn` / `--color-warn-bg` | `#9a6700` / `#d29922`; bg `#fff8c5` / `#4e3a0d` | 4xx warnings |
| | `text-err` / `bg-err-bg` | `--color-err` / `--color-err-bg` | `#d1242f` / `#f85149`; bg `#ffebe9` / `#4e1b1b` | 5xx errors / failures |
| | `text-cyan` | `--color-cyan` | `#0e7a86` / `#39c5cf` | 3xx redirects |
| | `text-purple` / `bg-purple-bg` | `--color-purple` / `--color-purple-bg` | `#8250df` / `#bc8cff`; bg `#fbefff` / `#2d1b4e` | POST badge, document type |
| **Timings** | `bg-timing-blocked` | `--color-timing-blocked` | `#818b98` / `#8b98a9` | Queueing / stalled |
| | `bg-timing-dns` | `--color-timing-dns` | `#0e7a86` / `#39c5cf` | DNS resolution |
| | `bg-timing-ssl` | `--color-timing-ssl` | `#8250df` / `#bc8cff` | TLS/SSL handshake |
| | `bg-timing-connect` | `--color-timing-connect` | `#9a6700` / `#d29922` | TCP connect |
| | `bg-timing-send` | `--color-timing-send` | `#0969da` / `#58a6ff` | HTTP send |
| | `bg-timing-wait` | `--color-timing-wait` | `#1a7f37` / `#3fb950` | TTFB / server wait |
| | `bg-timing-receive` | `--color-timing-receive` | `#d1242f` / `#f85149` | Content download |

--- | :--- | :--- | :--- |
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

Repeated UI component patterns are standardized in `src/index.css` under `@layer components` (alongside an `.sr-only` utility):

```css
@layer components {
  .btn-sm {
    @apply inline-flex items-center h-7 rounded border border-border bg-surface-2 px-2 text-[11px] font-medium text-text-dim hover:bg-surface-3 hover:text-text transition-colors select-none;
  }
  .btn-sm-accent {
    @apply inline-flex items-center h-7 rounded border border-accent-dim/50 bg-surface px-2 text-[10.5px] text-accent hover:bg-surface-3 transition-colors select-none;
  }
  .field {
    @apply h-7 rounded border border-border bg-surface-2 px-2 text-[11px] text-text-dim outline-none focus:border-accent transition-colors;
  }
}
```

---

## 3. Shared Component Governance Rules

Shared components located in `src/shared/ui/` (`RowList`, `badges`, `ui`, `TimingBar`, `Select`, `ConfirmDialog`, `Toast`, `icons`) should adhere to the following architecture:

1. **Avoid Store Imports**: Shared UI components should take data via props rather than importing `useStore`. The one current exception is `LoadingOverlay.tsx`, which reads the global `loading` flag from `src/store`.
2. **Props-Driven Action Handlers**: Interaction logic must be passed in via props (e.g. `onSelect`, `onHover`).
3. **Pure Presentation**: Shared UI components take data structures (`NormalizedEntry[]`, `HarFile`, etc.) and render markup using tokenized classes.

(`UploadButton` and `JsonTree` now live in the `ingest` and `detail` features.)

---

## 4. Typography & Fonts

The application uses self-hosted fonts for privacy and offline support:
- **Inter** (`--font-sans`): Used for all UI text, labels, and standard typography.
- **JetBrains Mono** (`--font-mono`): Used for code blocks, URLs, HTTP headers, and data grids.

Font files are served from `public/fonts/` and registered via `@font-face` in `src/index.css`.

---

## 5. Preferences & State Persistence

User preferences (theme, last active tab, sorting choices) are persisted to `localStorage`.
- **Theme Preferences**: Handled by `src/shared/lib/theme.ts` (`initTheme()`, called from `src/main.tsx`) which runs before React mounts to prevent unstyled flashes. Supports `light`, `dark`, and `system` modes.
- **UI Preferences**: Handled by `src/shared/lib/preferences.ts` and synced with the Zustand store.

---

## 6. Page & Layout Directory Structure

Code is organised as a shared kernel plus feature slices (see each feature's `README.md`):

```
src/
├── shared/                Reusable kit: lib/ (utilities), types/ (HAR types), ui/ (presentation primitives)
├── features/
│   ├── shell/             App-level layout (Header, Tabs, StatusBar, DropZone, palette)
│   ├── summary/           Summary metrics & breakouts
│   ├── requests/          Virtualized request list & filter toolbar
│   ├── detail/            Entry inspector (headers, payload, body)
│   ├── waterfall/         Sequential timeline waterfall
│   ├── compare/           Side-by-side capture comparison (Diff tab)
│   ├── ingest/            Upload, parse, storage
│   └── security/          Secret scan & redaction
├── store/                 Unified Zustand store composed from feature slices
└── adapters/              Node CLI and MCP server
```

---

## 7. Automated Verification

To check theme compliance and full project integrity:

```bash
# Check zero-raw-hex rule:
npm run check:theme

# Full validation pipeline:
npm run verify:all   # check:theme, lint, build, verify, test:all, test:unit, test:cli, test:mcp
```
