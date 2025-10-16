# Architecture Overview

## High-level overview

```
+---------------------------+        +---------------------------+
|  React Components (src/ui)|        |  QA Dashboard (public/)   |
|  - EstimatorWizard       |        |  - Wizard UI              |
|  - ConfiguratorPanel     |        |  - Backend configurator   |
+------------+--------------+        +-------------+-------------+
             |                                   |
             | uses shared logic                 | served by
             v                                   v
+---------------------------+        +---------------------------+
|  Pricing Logic (src/pricing)       |  Express API (src/backend)|
|  - calculateEstimate()             |  - /api/estimate          |
|  - Typed EstimateParameters        |  - /api/configuration/*   |
+------------+--------------+        |  - /api/blueprints        |
             |                        +---------------------------+
             v
+---------------------------+
|  Package Store (src/data) |
|  - Immutable seed data    |
|  - In-memory mutations    |
+---------------------------+
```

## Key modules

### `src/data`
- `initialPackageCatalog` defines door/trim/hardware pricing for every style/tier.
- `InMemoryPackageStore` exposes safe mutation helpers used by both the React layer and Express routes (component pricing, installation rates, resets).

### `src/pricing`
- `calculateEstimate` encapsulates all business rules for count-based and linear-foot projections, installation math, and tax handling.
- Unit tests target waste factors, installation toggles, and downstream mutations to ensure parity between the wizard and configurator.

### `src/backend`
- `createApp` wires middleware, static asset hosting, and REST endpoints.
- `/api/estimate` delegates to `calculateEstimate` for deterministic results.
- `/api/configuration/component` and `/api/configuration/installation` mutate the shared store so UI and tests stay in sync.
- `/api/blueprints` stores uploads in an ignored `uploads/` directory for QA validation.

### UI surfaces
- React components (`EstimatorWizard`, `ConfiguratorPanel`) abstract the data model for testing purposes.
- `public/index.html` provides a vanilla JS dashboard that orchestrates wizard flows, backend configuration, and blueprint uploads for end-to-end tests.
- The legacy `packages2.html` remains available unchanged inside the `public/` directory.

## Testing strategy

- **Vitest** covers pricing calculations, Express endpoints (via Supertest), and React component behaviour.
- **Playwright** exercises the wizard happy path, component price tweaks, and blueprint uploads against the running Express server.
- TypeScript enforces strict typing across modules and helpers.

## Future improvements

- Swap in persistent storage for blueprint uploads and package mutations.
- Promote the React components to the QA dashboard for a single rendering stack.
- Replace the deprecated Multer v1.x runtime once a stable 2.x release is available.
