# Contributing to Analysor

We love your input! We want to make contributing to Analysor as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Development Setup

1. Fork the repo and clone your fork
2. Install dependencies: `npm install`
3. Run the development server: `npm run dev`
4. Make your changes in a new branch

## Our Development Process

- **Single Responsibility Principle (SRP)**: Ensure files and components do exactly one thing.
- **Zero-Hex CSS Constraint**: All CSS styling must use the HSL variables defined in `src/index.css`. Raw hex codes or ad-hoc colors are prohibited.
- **Feature Layout**: Code lives in feature slices under `src/features/<name>/` (`components/`, `lib/`, `state/`), with cross-cutting code in `src/shared/` and the CLI/MCP surfaces in `src/adapters/`. See `docs/adr/`.
- **State Management**: We use one Zustand store composed in `src/store/index.ts` from feature-owned slices (`src/features/ingest/state/fileSlice.ts`, `src/features/requests/state/filterSlice.ts`, `src/features/shell/state/uiSlice.ts`). Do not create monolithic store files.
- **Linting & Formatting**: Ensure your code passes `npm run lint`. We use oxlint for fast, strict linting.
- **Type Checking**: `npx tsc -p tsconfig.cli.json --noEmit && npx tsc -p tsconfig.app.json --noEmit` (browser and Node targets).
- **Testing**: Run `npm run verify:all` before submitting a PR. It runs the theme token check, lint, build, the Playwright smoke tests (`verify`, `test:all`), Vitest unit tests, and the CLI and MCP smoke tests. The Playwright smoke tests need a running server (`npm run dev` or `analysor view`) and read `PORT` (default 5176). GitHub Actions runs the same gates, plus the CLI/MCP QA suites, on every push to `master` and every pull request (`.github/workflows/ci.yml`).

## Releasing to npm

Maintainers only. Bump `version` in `package.json` (and the lockfile: `npm version <patch|minor|major> --no-git-tag-version`), then run `npm publish`. `prepublishOnly` builds the web UI and the Node bundles (`dist/`, `dist-node/`), runs the unit tests, and runs `npm run test:pack`, which installs the packed tarball into an empty folder and drives the installed `analysor` and `analysor-mcp` commands. Check the file list with `npm pack --dry-run` first.

## Pull Requests

1. Create a new branch from `master`.
2. Ensure your changes include appropriate tests.
3. Make sure the test suite passes (`npm run verify:all`).
4. Submit a Pull Request with a clear description of the problem and your solution.

## Bug Reports

We use GitHub issues to track public bugs. Report a bug by opening a new issue; it's that easy!
Great Bug Reports tend to have:
- A quick summary and/or background
- Steps to reproduce
- What you expected would happen
- What actually happens
- Notes (possibly including why you think this might be happening, or stuff you tried that didn't work)

## License

By contributing, you agree that your contributions will be licensed under its MIT License.
