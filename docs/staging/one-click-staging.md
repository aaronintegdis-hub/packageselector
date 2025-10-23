# One-click staging deploy (Vercel + Render)

This guide explains how to publish the Integrity Package Management tool to a zero-admin staging stack. The goal is to make it trivial to share a live URL for the SPA and its companion API without any bespoke infrastructure or AWS expertise. The workflow pairs **Vercel** for the web front-end and **Render** for the API with managed data stores, and it is backed by repeatable automation (`pnpm deploy:staging` and GitHub Actions) and sample secrets files.

---

## Overview

| Layer | Platform | Details |
| --- | --- | --- |
| Web SPA | Vercel | Static export served from the repo. Preview URLs per branch with environment variable parity. |
| API | Render web service | Continuous deploy via deploy hook. Expects the API source in this repository (e.g. `/api`). |
| Database | Render Managed Postgres | Provisioned once; connection string exposed as `DATABASE_URL`. |
| Cache | Render Managed Redis | Used for background jobs/session caching. Connection string exposed as `REDIS_URL`. |
| Object storage | Render Disk (fast path) or any S3-compatible provider | Mount at `/data` in Render or configure access keys for S3/MinIO, etc. |
| Automation | GitHub Actions + `pnpm deploy:staging` | Single command to trigger both deploy hooks and report status. |

---

## Quick Start Checklist

1. Copy the example environment files from `env/` and fill in the placeholders with real secrets.
2. Create a Vercel project that points at this repository and configure the web staging env vars.
3. Create a Render web service for the API, attach Postgres, Redis, and storage, and configure the environment variables from the sample file.
4. Generate deploy hooks for both Vercel and Render. Paste the hook URLs into `env/.env.staging` (or save them as GitHub secrets).
5. Add the secrets to the repository (Vercel project settings, Render service settings, and GitHub Actions environment).
6. Run `pnpm deploy:staging` locally or trigger the "Deploy staging" GitHub Action to ship the latest code to staging.

The sections below expand each step with detail.

---

## Web staging on Vercel

1. **Create the project**
   - Import this repository into Vercel.
   - Framework preset: **Other**.
   - Root directory: project root (`.`).
   - Build command: leave blank (Vercel will treat `packages2.html` as static content).
   - Output directory: `.`
   - Add a rewrite rule via `vercel.json` (already committed) so `/` resolves to `packages2.html`.

2. **Environment variables**
   - Mirror the keys in `env/.env.staging.web.example` under the "Preview" environment.
   - Set `NEXT_PUBLIC_API_URL` to the Render API staging hostname.
   - Optionally add analytics/Sentry keys if you have them.

3. **Branch previews**
   - Enable "Preview Deployments" and "Automatically expose Preview Deployments for every git branch" in project settings.
   - Optionally protect previews behind a password using Vercel's built-in feature.

4. **Deploy hook**
   - In Vercel → Settings → Deploy Hooks, create a new hook (e.g. `staging`).
   - Copy the generated URL into `env/.env.staging` as `VERCEL_DEPLOY_HOOK_URL`.

---

## API staging on Render

1. **Create the web service**
   - Render dashboard → New → Web Service → "Build and deploy from a repo".
   - Choose this repository and point the root directory to your API folder (for example `api/`).
   - Build command: `pnpm install --frozen-lockfile && pnpm build` (adjust to your API's build pipeline).
   - Start command: `pnpm start` or `pnpm run start:staging`.
   - Instance type: start with **Starter**; you can scale later.

2. **Attach managed Postgres**
   - Render dashboard → New → PostgreSQL.
   - Choose the same region as the web service.
   - After creation, use the "Connect" tab to copy the internal connection string.
   - Add it to the API service as `DATABASE_URL`.

3. **Attach managed Redis**
   - Render dashboard → New → Redis.
   - Enable TLS if your stack requires it.
   - Copy the connection string and add it to the API service as `REDIS_URL`.

4. **Add object storage**
   - Option A (fast path): add a Render Disk in the web service advanced settings, mount it at `/data`, and expose `STORAGE_DRIVER=disk` and `DISK_MOUNT_PATH=/data`.
   - Option B (portable): provision an S3-compatible bucket (AWS S3, Cloudflare R2, MinIO, etc.) and fill in the S3 keys from `env/.env.staging.api.example`.

5. **Environment variables & secrets**
   - Paste the contents of your filled-out `env/.env.staging.api` file into Render → Environment → Secret Files.
   - Ensure any framework-specific secrets (JWT keys, SMTP credentials) are also present.

6. **Deploy & migration hooks**
   - Render → Settings → Deploy Hooks → generate a "Manual Deploy Hook"; store as `RENDER_DEPLOY_HOOK_URL`.
   - If migrations should run separately, create a second deploy hook targeting a background task or CLI blueprint and store as `RENDER_MIGRATIONS_DEPLOY_HOOK_URL`.

---

## Automation workflow

### `pnpm deploy:staging`

The new script (`scripts/deploy-staging.mjs`) loads `.env.staging` (or the file specified by `STAGING_ENV_FILE`), gathers git metadata, and calls each configured deploy hook. It provides structured logging and fails fast on non-2xx responses.

```bash
pnpm deploy:staging                          # loads env/.env.staging or .env.staging
STAGING_ENV_FILE=env/.env.staging pnpm deploy:staging  # explicit env file
```

Optional variables (`RENDER_API_KEY`, `RENDER_SERVICE_ID`) enable a status summary by querying the Render API after the hooks fire.

### GitHub Actions

`.github/workflows/deploy-staging.yml` runs on pushes to `main` or via manual dispatch. It:

1. Checks out the repo.
2. Installs the pinned pnpm version.
3. Executes `pnpm deploy:staging` with secrets injected from the GitHub environment.

Configure the following repository or environment secrets (names can be changed if you update the workflow):

- `VERCEL_DEPLOY_HOOK_URL`
- `RENDER_DEPLOY_HOOK_URL`
- `RENDER_MIGRATIONS_DEPLOY_HOOK_URL` *(optional but recommended)*
- `RENDER_API_KEY`
- `RENDER_SERVICE_ID`
- Any additional metadata you want exposed to the script (e.g. `STAGING_NOTES`).

---

## Secrets management reference

- **Local development**: duplicate `env/.env.staging.example` to `env/.env.staging` and keep it out of version control (covered by `.gitignore`).
- **Vercel**: Project → Settings → Environment Variables (Preview). Use the values from `env/.env.staging.web.example` and ensure sensitive keys are masked.
- **Render**: Service → Environment → Secret Files. Render automatically injects the secrets at runtime and into the build step.
- **GitHub Actions**: Repository → Settings → Secrets and Variables → Actions. Store each hook/token as a secret and map them in the workflow `env:` block.

Keep production credentials in a separate `.env.production` (not committed) and never re-use staging secrets for production.

---

## Fallback: Railway or Fly.io

If Render is unavailable or you prefer an alternative host, use the same general architecture:

### Railway
1. Create two Railway services: one for the API (Node/Express) and one for Postgres (managed plugin). Railway automatically exposes `DATABASE_URL`.
2. Add the Redis plugin if required, or bring your own Upstash Redis URL.
3. Configure environment variables using the Railway UI or the `railway variables` CLI.
4. Generate a Railway "Deployment Trigger" token and replace the Render hook URL in `env/.env.staging` with `https://webhooks.railway.app/deploy/${serviceId}?key=${token}`.
5. Update `RENDER_API_KEY`/`RENDER_SERVICE_ID` variables to `RAILWAY_TOKEN`/`RAILWAY_SERVICE_ID` if you extend the script for Railway's GraphQL API.

### Fly.io
1. Install the Fly CLI and run `fly launch` inside your API directory. Choose a unique app name (e.g. `integrity-api-staging`).
2. Provision Postgres with `fly postgres create`. Attach it to the app (`fly postgres attach`). Use `fly secrets set DATABASE_URL=...`.
3. Provision Redis via Upstash or another provider; set `REDIS_URL` as a Fly secret.
4. For object storage, either mount a Fly volume (`fly volumes create data --size 1 --region ...`) or configure S3 credentials.
5. Create a deploy token with `fly tokens create deploy -n staging-ci` and plug it into GitHub secrets. Replace the Render hook URL with a GitHub Action step that runs `fly deploy` using that token when staging deployments are triggered.

The `scripts/deploy-staging.mjs` file is intentionally small so you can swap Render-specific variables for Railway or Fly equivalents with minimal changes.

---

## Troubleshooting

- **Hook returns 403**: Verify that the token/key appended to the deploy hook URL is still valid and that you copied the full URL.
- **Git metadata missing**: If the script runs outside of git (e.g. in a packaged container), populate `STAGING_GIT_BRANCH` and `STAGING_COMMIT_SHA` environment variables manually.
- **Render deploy stalls**: Trigger migrations via the dedicated hook to avoid long-running tasks in the main deploy hook. Ensure your Postgres plan supports the migration workload.
- **Vercel preview not updated**: Confirm that the project is set to "Automatically expose Pull Request previews" and that the hook corresponds to the correct project.

With these pieces in place, staging becomes a single command (`pnpm deploy:staging`) or a button click in GitHub Actions, producing shareable URLs for both the web UI and API every time.
