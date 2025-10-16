# Integrity Package Platform

A unified developer platform for modeling door, trim, and hardware packages across customer-facing quoting flows and internal pricing configuration. The project now ships with automated quality gates, typed pricing logic, an Express API, React component coverage, and Playwright end-to-end workflows.

## Project structure

```
├── public/               # Static assets (QA dashboard + legacy packages page)
├── src/
│   ├── backend/          # Express application and entrypoint
│   ├── data/             # Shared package catalogue + mutable store
│   ├── pricing/          # Core estimation logic (unit tested)
│   └── ui/components/    # React components covered by Vitest
├── tests/                # Unit + integration suites (Vitest + Supertest)
├── e2e/                  # Playwright end-to-end specs
├── docs/                 # Architecture and API references
└── package.json
```

## Getting started

```bash
npm install
npm run dev              # Start the Express server on http://localhost:3000
```

The QA dashboard is available at `http://localhost:3000/`. The legacy static wizard remains accessible at `http://localhost:3000/packages2.html`.

## Quality automation

| Command | Description |
| --- | --- |
| `npm run lint` | ESLint for TypeScript, React, and accessibility rules |
| `npm run typecheck` | TypeScript `--noEmit` project validation |
| `npm run test` | Vitest unit & integration suites (pricing + API + React) |
| `npm run test:e2e` | Playwright workflows (wizard, configurator, blueprint upload) |
| `npm run coverage` | Vitest with C8 coverage reporters |

> **Note**: The Playwright suite expects browsers to be installed once via `npx playwright install --with-deps`.

## Development workflow

1. Update pricing data through the backend configurator or the React components—both mutate the shared in-memory catalogue.
2. Use `npm run test` to validate pricing calculations, API regressions, and component behaviour.
3. Run `npm run test:e2e` before merging to cover the full wizard, configurator tweaks, and blueprint upload from the QA dashboard.

## Deployment notes

- The Express app serves static assets from `public/` and exposes JSON endpoints under `/api/*`.
- Uploaded blueprints are stored temporarily in the `uploads/` directory (ignored from version control). Replace with persistent storage before production use.

## Continuous integration

GitHub Actions (see `.github/workflows/ci.yml`) run linting, type checks, unit/integration tests, Playwright E2E suites, and upload coverage reports on every pull request.

## Further documentation

- [Architecture overview](./docs/architecture.md)
- [API reference](./docs/api.md)
