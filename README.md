# Local development quickstart

This repository contains a static HTML demo of the Integrity Pro-Ready estimator. To make local bootstrapping consistent across projects, this repo includes portable scripts and pnpm tasks that bring up a standard local stack (Postgres, Redis, MinIO) and start dev processes with a single command.

Outcome: after prerequisites, run:

- pnpm setup
- pnpm dev

That will:
- verify Node 18+ and pnpm (auto-enabling Corepack)
- copy .env.example files and generate secrets
- start Docker Compose services for Postgres, Redis, and MinIO
- create an S3 bucket using MinIO's mc CLI
- run Prisma migrations and seed if a Prisma schema exists
- start dev services (API, web, and blueprint service if they exist) and tail logs
- for this repo, serve the static HTML file on a local port if no web app exists

## Prerequisites

- Node.js 18+ (LTS recommended)
- Docker (Docker Desktop on macOS/Windows; Docker Engine on Linux)
- pnpm (optional — scripts will auto-enable via Corepack if available)
- macOS or Linux; Windows is supported via Git Bash

## One-time setup

Install dependencies and bring up infra:

```
pnpm setup
```

This will:
- Ensure Node 18+ and pnpm
- Copy .env.example to .env and generate secure secrets
- Create infra/docker-compose.yml when missing and start containers
- Create a local S3 bucket (defaults to `local-bucket`)
- Run Prisma migrations and seeds if `prisma/schema.prisma` is present

## Start development

```
pnpm dev
```

The dev script concurrently starts services if they exist:
- API: apps/api or api (port 3001)
- Web: apps/web or web (port 3000)
- Blueprint service: services/blueprint (port 4000)

For this static demo, it will serve the HTML page from repo root using Python's http.server on port 5173 and tail logs in `.logs/`.

Stop dev processes with Ctrl+C. Infrastructure can be stopped with:

```
pnpm infra:down
```

## Useful tasks

- pnpm infra:up — start Docker Compose stack
- pnpm infra:down — stop and remove the stack
- pnpm db:migrate — run Prisma migrations (if schema present)
- pnpm db:seed — seed database (if configured)

## Configuration

Default environment values are in `.env.example` at the repo root:

```
POSTGRES_DB=appdb
POSTGRES_USER=app
POSTGRES_PASSWORD=CHANGE_ME_PASSWORD
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=CHANGE_ME_MINIO
LOCAL_S3_BUCKET=local-bucket
```

These are copied to `.env` during setup and secrets are randomized automatically.

## Troubleshooting

- Ensure Docker is running before `pnpm setup`.
- If `pnpm` is not installed, the scripts attempt to enable it via Corepack. You can also install pnpm manually: https://pnpm.io/installation
- If ports 5432/6379/9000/9001 are occupied, stop any conflicting processes or adjust your Docker port mappings in `infra/docker-compose.yml`.
- On Windows, run commands from Git Bash (bundled with Git for Windows) for the best compatibility.
