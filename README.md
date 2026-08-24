# Analysor

A fast, offline-first viewer for [HAR (HTTP Archive)](https://en.wikipedia.org/wiki/HAR_(file_format)) files. Load one or more captures and inspect requests, timings, and traffic patterns without uploading anything anywhere.

## Features

- **Drag & drop** one or more `.har` files (or use the Upload button) — everything stays in your browser
- **Summary view** — request/byte/latency metrics, status/method/domain/resource-type breakouts, slowest/largest/failed request lists
- **Requests view** — virtualized table with search (URL, headers, query, body), status/method/type/domain filters, sorting, and CSV/JSON export
- **Entry inspector** — per-request timings bar, headers, cookies, query string, POST data, response body (JSON tree, raw, or image), curl export, cache & initiator info
- **Waterfall view** — sequential phase timing bars with zoom and fit-to-capture
- **Compare** — load two HARs and compare headline metrics side by side

## Getting started

```bash
npm install
npm run dev      # start the dev server
```

## Scripts

| Command             | Description                                    |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                      |
| `npm run build`     | Type-check and produce a production build      |
| `npm run preview`   | Preview the production build                   |
| `npm run lint`      | Lint with oxlint                               |
| `npm run check:theme` | Check for zero raw hex values outside `index.css` |
| `npm run verify`    | Parse every sample HAR and print stats         |
| `npm run verify:all`| Run theme check, lint, build, unit tests, and HAR verification |
| `npm test`          | Playwright smoke test against a running server |
| `npm run test:unit` | Run vitest unit tests for `src/lib` logic      |

## Project structure

```
src/
  components/
    shell/        App-level layout containers (Header, Tabs, StatusBar, DropZone)
    shared/       Reusable UI kit — 100% props-driven, store-decoupled
    pages/        Page feature view containers (summary/, requests/, detail/, waterfall/, diff/)
  lib/            Pure logic: har normalization, stats/filtering, formatting,
                  curl/prettify, export, waterfall math, parse worker plumbing
  store.ts        App state (files, tabs, compare) built on zustand
  types/har.ts    HAR 1.2 type definitions
  theme.md        Design tokens and governance specification
tests/            Smoke test, token enforcer script, HAR verification script, vitest unit tests
```

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, zustand, @tanstack/react-virtual.
HAR parsing runs in a Web Worker (`src/lib/parseWorker.ts`) so large captures don't block the UI.
