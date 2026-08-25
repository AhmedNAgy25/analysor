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
- **State Management**: We use Zustand with a sliced architecture (`src/store/slices/`). Do not create monolithic store files.
- **Linting & Formatting**: Ensure your code passes `npm run lint`. We use oxlint for fast, strict linting.
- **Testing**: Run `npm run verify:all` before submitting a PR. This includes E2E Playwright tests and theme token validation.

## Pull Requests

1. Create a new branch from `main`.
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
