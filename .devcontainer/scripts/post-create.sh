#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

log() {
  printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$1"
}

has_pnpm_script() {
  local script_name="$1"
  [ -f package.json ] || return 1
  node -e "
const fs = require('fs');
try {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  if (pkg && pkg.scripts && pkg.scripts['"$script_name"']) {
    process.exit(0);
  }
} catch (error) {}
process.exit(1);
" >/dev/null 2>&1
}

run_pnpm_script() {
  local script_name="$1"
  shift || true

  if ! command -v pnpm >/dev/null 2>&1; then
    log "pnpm is not available; skipping '$script_name'."
    return 0
  fi

  if has_pnpm_script "$script_name"; then
    log "Running pnpm script '$script_name'."
    pnpm run "$script_name" "$@"
  else
    log "Script '$script_name' is not defined; skipping."
  fi
}

run_executable_script() {
  local candidate="$1"
  if [ -x "$candidate" ]; then
    log "Executing $candidate."
    "$candidate"
    return 0
  fi
  return 1
}

log "Starting post-create automation."

if [ -f package.json ]; then
  run_pnpm_script "setup-local"
else
  run_executable_script "./setup-local" || \
    run_executable_script "./scripts/setup-local.sh" || \
    log "No package.json or setup-local script found; skipping local bootstrap."
fi

if command -v docker >/dev/null 2>&1; then
  if [ -f docker-compose.yml ] || [ -f compose.yaml ]; then
    log "Bringing up Docker Compose services."
    docker compose up -d || log "Docker Compose bring-up failed; continuing."
  else
    log "No docker-compose file detected; skipping service provisioning."
  fi
else
  log "Docker CLI unavailable; ensure the Docker-in-Docker feature is enabled."
fi

if command -v mc >/dev/null 2>&1; then
  MINIO_ALIAS="${MINIO_ALIAS:-local}"
  MINIO_ENDPOINT="${MINIO_ENDPOINT:-http://127.0.0.1:9000}"
  MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-minioadmin}"
  MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-minioadmin}"
  MINIO_BUCKET="${MINIO_BUCKET:-app-bucket}"

  log "Attempting to configure MinIO alias '$MINIO_ALIAS'."
  if mc alias set "$MINIO_ALIAS" "$MINIO_ENDPOINT" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null 2>&1; then
    log "Ensuring MinIO bucket '$MINIO_BUCKET' exists."
    mc mb --ignore-existing "$MINIO_ALIAS/$MINIO_BUCKET" >/dev/null 2>&1 || \
      log "Unable to create bucket '$MINIO_BUCKET'. Verify MinIO is running."
  else
    log "Failed to configure MinIO alias. Verify that MinIO is reachable at $MINIO_ENDPOINT."
  fi
else
  log "MinIO client (mc) not found; skipping bucket provisioning."
fi

if [ -f package.json ]; then
  run_pnpm_script "db:migrate"
  run_pnpm_script "db:seed"
else
  log "package.json missing; skipping database migrations and seeds."
fi

if has_pnpm_script "dev"; then
  log "Launching development server (background). Logs: /tmp/pnpm-dev.log"
  nohup pnpm run dev -- --host 0.0.0.0 >/tmp/pnpm-dev.log 2>&1 &
else
  log "No 'dev' script found; skipping app startup."
fi

log "Post-create automation completed."
