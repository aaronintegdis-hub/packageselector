# Integrity Package Management Tool

This repository contains a single-page estimator for Integrity trim and door packages. It ships as a static HTML document (`packages2.html`) with embedded styling and JavaScript for both the customer-facing estimator and the internal pricing configurator.

## Project layout

```
.
├── packages2.html           # Main SPA entry point
├── scripts/deploy-staging.mjs
├── docs/
│   └── staging/one-click-staging.md
├── env/
│   ├── .env.staging.api.example
│   ├── .env.staging.web.example
│   └── .env.staging.example
└── .github/workflows/deploy-staging.yml
```

## Development

Open `packages2.html` in a browser to run the estimator locally. No build tooling is required.

## One-click staging

Staging is driven by Vercel (web) and Render (API) deploy hooks. Fill in the sample environment files under `env/`, then:

```bash
pnpm deploy:staging
```

The command triggers both deploy hooks and optionally reports Render deployment status if the API key and service ID are available.

See [`docs/staging/one-click-staging.md`](docs/staging/one-click-staging.md) for the comprehensive walkthrough, including secrets management and fallback options (Railway, Fly.io).
