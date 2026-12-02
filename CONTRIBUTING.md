# Contributing to Analysor

We love your input! We want to make contributing to Analysor as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Picking an Issue

Issues labeled `good first issue` or `help wanted` are open to anyone.

- **The first pull request wins, not the first comment.** A comment such as "I'm on it" does not reserve an issue. To claim one, open a pull request, even a draft, and link the issue (`Fixes #123`).
- **It is fine to comment first** to say how you plan to fix it, especially for larger changes. That helps others avoid duplicate work, but it is not a reservation.
- **If two pull requests fix the same issue,** the maintainer reviews them in the order they were opened and merges the first one that is complete and correct.
- **If you can no longer work on something,** a short comment helps others pick it up.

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
- **Testing**: Run `npm run verify:all` before submitting a PR. It runs the theme token check, lint, build, the Playwright smoke tests (`verify`, `test:all`), Vitest unit tests, and the CLI and MCP smoke tests. The Playwright smoke tests need a running server (`npm run dev` or `analysor view`) and read `PORT` (default 5176). GitHub Actions runs the same gates, plus the CLI/MCP QA suites, on every push to `dev` or `master` and every pull request (`.github/workflows/ci.yml`). A change that only touches documentation (Markdown files other than `CHANGELOG.md`, `docs/`, `LICENSE`, issue templates, `CODEOWNERS`) skips the build and tests and passes in seconds; `scripts/ci/docs-only.sh` decides. Releases always run every gate.

## Branches and Releases

| Branch | Holds | Takes pull requests from |
| :--- | :--- | :--- |
| `feat/*`, `fix/*` | One piece of work | - |
| `dev` | Finished work waiting for the next release | `feat/*`, `fix/*`, forks |
| `master` | Released code only | `dev`, or `hotfix/*` for an urgent fix |

`.github/workflows/pr-rules.yml` checks this on every pull request.

### Changelog

Every pull request to `dev` adds a line under **Unreleased** in `CHANGELOG.md`, written for someone who uses Analysor. If nothing changes for users (tests, CI, refactoring), a maintainer adds the `skip-changelog` label instead.

### Releasing to npm

Maintainers only.

1. On a branch from `dev`, run `npm run release -- patch` (or `minor`, `major`). It bumps `package.json` and the lockfile and dates the Unreleased notes. It does not commit or publish. Merge that branch into `dev`.
2. Open a pull request from `dev` to `master` and merge it with a **merge commit**, not a squash, so the two branches keep the same history.
3. `.github/workflows/release.yml` runs every gate, publishes to npm, and creates the `vX.Y.Z` tag and a GitHub Release with the changelog notes.

**Merging a new version into `master` publishes it.** A push whose version is already on npm only runs the gates; use the `no-release` label on such a pull request. If a run stops halfway, start it again: steps that are already done are skipped.

For an urgent fix, branch `hotfix/*` from `master`, run `npm run release -- patch` there, merge it into `master`, then open a pull request from `master` to `dev`.

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm token is stored. It is set up on npmjs.com (package Settings, Trusted publishing) for this repository and the workflow file `release.yml`, with `npm publish` allowed. Renaming that file breaks publishing. To publish by hand instead, run `npm publish`; `prepublishOnly` builds, tests and packs first.

## Pull Requests

1. Create a new branch from `dev`.
2. Ensure your changes include appropriate tests.
3. Add a line to `CHANGELOG.md` under **Unreleased**.
4. Make sure the test suite passes (`npm run verify:all`).
5. Submit a Pull Request to `dev` with a clear description of the problem and your solution.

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
