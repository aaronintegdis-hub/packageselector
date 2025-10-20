#!/usr/bin/env bash
set -Eeuo pipefail

# One-command local bootstrap
# - Checks Node >= 18 and pnpm (via Corepack)
# - Copies .env.example to .env and generates secrets
# - Starts Docker Compose for Postgres, Redis, MinIO
# - Creates an S3 bucket via MinIO mc CLI
# - Runs Prisma migrations and seeds (if Prisma schema exists)
# - Verifies infra health endpoints
# - Works on macOS/Linux and Windows via Git Bash

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$REPO_ROOT/.logs"
INFRA_DIR="$REPO_ROOT/infra"
COMPOSE_FILE="$INFRA_DIR/docker-compose.yml"
COMPOSE_PROJECT_NAME="localstack"
COMPOSE_NETWORK="${COMPOSE_PROJECT_NAME}_net"
DEFAULT_S3_BUCKET="local-bucket"
DEFAULT_POSTGRES_DB="appdb"
DEFAULT_POSTGRES_USER="app"
DEFAULT_POSTGRES_PASSWORD="app_password"
DEFAULT_MINIO_USER="minioadmin"
DEFAULT_MINIO_PASSWORD="minioadmin"

mkdir -p "$LOG_DIR"

# --- Logging helpers ---
if [[ -t 1 ]]; then
  BOLD='\033[1m'; RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[0;33m'; BLUE='\033[0;34m'; NC='\033[0m'
else
  BOLD=''; RED=''; GREEN=''; YELLOW=''; BLUE=''; NC=''
fi

info()    { echo -e "${BLUE}➤${NC} $*"; }
success() { echo -e "${GREEN}✔${NC} $*"; }
warn()    { echo -e "${YELLOW}⚠${NC} $*"; }
error()   { echo -e "${RED}✖${NC} $*" 1>&2; }
section() { echo -e "\n${BOLD}==> $*${NC}\n"; }

on_err() {
  error "Setup failed. Check logs in $LOG_DIR and messages above."
}
trap on_err ERR

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    error "Required command '$1' not found in PATH."
    return 1
  fi
}

semver_ge() {
  # returns 0 if $1 >= $2
  # naive semver compare major.minor.patch
  local IFS=.
  local i ver1=($1) ver2=($2)
  # fill empty fields in ver1 with zeros
  for ((i=${#ver1[@]}; i<3; i++)); do ver1[i]=0; done
  for ((i=${#ver2[@]}; i<3; i++)); do ver2[i]=0; done
  for ((i=0; i<3; i++)); do
    if ((10#${ver1[i]} > 10#${ver2[i]})); then return 0; fi
    if ((10#${ver1[i]} < 10#${ver2[i]})); then return 1; fi
  done
  return 0
}

random_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 32 | tr -d '\n' | tr '/+' 'AZ'
  else
    # fallback: 32 random bytes hex
    od -vAn -N32 -tx1 < /dev/urandom | tr -d ' \n'
  fi
}

compose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose -p "$COMPOSE_PROJECT_NAME" -f "$COMPOSE_FILE" "$@"
  else
    docker-compose -p "$COMPOSE_PROJECT_NAME" -f "$COMPOSE_FILE" "$@"
  fi
}

wait_for_http() {
  local url="$1"; shift
  local max_wait="${1:-60}"
  local start_ts=$(date +%s)
  while true; do
    if curl -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    local now=$(date +%s)
    if (( now - start_ts > max_wait )); then
      return 1
    fi
    sleep 1
  done
}

wait_for_port() {
  local host="$1"; local port="$2"; local max_wait="${3:-60}"
  local start_ts=$(date +%s)
  while true; do
    if command -v nc >/dev/null 2>&1; then
      if nc -z "$host" "$port" >/dev/null 2>&1; then return 0; fi
    else
      if (echo >"/dev/tcp/$host/$port") >/dev/null 2>&1; then return 0; fi
    fi
    local now=$(date +%s)
    if (( now - start_ts > max_wait )); then
      return 1
    fi
    sleep 1
  done
}

copy_env_examples() {
  section "Copying .env.example files"
  local found=0
  while IFS= read -r -d '' example; do
    found=1
    local target="${example%.env.example}.env"
    if [[ -f "$target" ]]; then
      info "Skipping existing $(realpath --relative-to="$REPO_ROOT" "$target" 2>/dev/null || echo "$target")"
    else
      cp "$example" "$target"
      success "Created $(realpath --relative-to="$REPO_ROOT" "$target" 2>/dev/null || echo "$target")"
    fi
  done < <(find "$REPO_ROOT" -maxdepth 4 -type f -name ".env.example" -print0)
  if [[ "$found" -eq 0 ]]; then
    warn "No .env.example files found. Creating a default one at project root."
    create_default_env_example
    if [[ ! -f "$REPO_ROOT/.env" ]]; then
      cp "$REPO_ROOT/.env.example" "$REPO_ROOT/.env"
      success "Created .env from .env.example"
    fi
  fi
}

create_default_env_example() {
  cat > "$REPO_ROOT/.env.example" <<'EOF'
# Generic local defaults used by setup-local.sh
# You can customize as needed.
POSTGRES_DB=appdb
POSTGRES_USER=app
POSTGRES_PASSWORD=CHANGE_ME_PASSWORD
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=CHANGE_ME_MINIO
LOCAL_S3_BUCKET=local-bucket
EOF
}

hydrate_env_secrets() {
  section "Hydrating secrets in .env files"
  while IFS= read -r -d '' envfile; do
    # Replace placeholders with strong random secrets
    if grep -Eq '^POSTGRES_PASSWORD=(CHANGE_ME|CHANGE_ME_PASSWORD|)$' "$envfile" 2>/dev/null; then
      local secret
      secret=$(random_secret)
      sed -i.bak "s#^POSTGRES_PASSWORD=.*#POSTGRES_PASSWORD=${secret}#" "$envfile" && rm -f "$envfile.bak"
      info "Generated POSTGRES_PASSWORD in $(basename "$envfile")"
    fi
    if grep -Eq '^MINIO_ROOT_PASSWORD=(CHANGE_ME|CHANGE_ME_MINIO|)$' "$envfile" 2>/dev/null; then
      local secret
      secret=$(random_secret)
      sed -i.bak "s#^MINIO_ROOT_PASSWORD=.*#MINIO_ROOT_PASSWORD=${secret}#" "$envfile" && rm -f "$envfile.bak"
      info "Generated MINIO_ROOT_PASSWORD in $(basename "$envfile")"
    fi
    for key in APP_SECRET JWT_SECRET SESSION_SECRET NEXTAUTH_SECRET; do
      if grep -Eq "^${key}=(CHANGE_ME|)$" "$envfile" 2>/dev/null; then
        local secret
        secret=$(random_secret)
        sed -i.bak "s#^${key}=.*#${key}=${secret}#" "$envfile" && rm -f "$envfile.bak"
        info "Generated ${key} in $(basename "$envfile")"
      fi
    done
  done < <(find "$REPO_ROOT" -maxdepth 4 -type f -name ".env" -print0)
}

check_node_pnpm() {
  section "Checking Node.js and pnpm"
  require_cmd node
  local nodev
  nodev=$(node -v | sed -E 's/^v//')
  if ! semver_ge "$nodev" "18.0.0"; then
    error "Node >= 18 is required. Found: $nodev"
    error "Install Node 18+ (LTS) and rerun this script."
    exit 1
  fi
  success "Node $nodev"

  if command -v corepack >/dev/null 2>&1; then
    info "Enabling Corepack"
    corepack enable >/dev/null 2>&1 || true
    corepack prepare pnpm@latest --activate >/dev/null 2>&1 || true
  fi

  if ! command -v pnpm >/dev/null 2>&1; then
    warn "pnpm not found. Attempting to activate via Corepack."
    if command -v corepack >/dev/null 2>&1; then
      corepack prepare pnpm@latest --activate
    fi
  fi
  if command -v pnpm >/dev/null 2>&1; then
    success "pnpm $(pnpm -v)"
  else
    warn "pnpm not available. You can still proceed, but pnpm tasks will not work until installed."
  fi
}

setup_infra_files() {
  section "Preparing Docker Compose infrastructure files"
  mkdir -p "$INFRA_DIR"
  if [[ ! -f "$COMPOSE_FILE" ]]; then
    cat > "$COMPOSE_FILE" <<'YAML'
version: '3.9'
name: localstack

networks:
  localstack_net:
    name: localstack_net

volumes:
  pg_data:
  minio_data:
  redis_data:

services:
  postgres:
    image: postgres:15
    container_name: localstack_postgres
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-appdb}
      POSTGRES_USER: ${POSTGRES_USER:-app}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-app_password}
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-app}"]
      interval: 5s
      timeout: 3s
      retries: 20
    volumes:
      - pg_data:/var/lib/postgresql/data
    networks:
      - localstack_net

  redis:
    image: redis:7
    container_name: localstack_redis
    command: ["redis-server", "--appendonly", "yes"]
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 20
    volumes:
      - redis_data:/data
    networks:
      - localstack_net

  minio:
    image: quay.io/minio/minio:latest
    container_name: localstack_minio
    environment:
      MINIO_ROOT_USER: ${MINIO_ROOT_USER:-minioadmin}
      MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD:-minioadmin}
    command: ["server", "/data", "--console-address", ":9001"]
    ports:
      - "9000:9000"
      - "9001:9001"
    volumes:
      - minio_data:/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/ready"]
      interval: 5s
      timeout: 3s
      retries: 20
    networks:
      - localstack_net
YAML
    success "Created $COMPOSE_FILE"
  else
    info "Compose file already present."
  fi
}

start_infra() {
  section "Starting infrastructure (Docker Compose)"
  require_cmd docker
  if ! docker info >/dev/null 2>&1; then
    error "Docker does not seem to be running. Please start Docker Desktop or the Docker daemon."
    exit 1
  fi

  # Load env from root .env if present
  if [[ -f "$REPO_ROOT/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$REPO_ROOT/.env"
    set +a
  fi

  compose pull >/dev/null 2>&1 || true
  compose up -d
  compose ps

  info "Waiting for Postgres (5432) to be ready..."
  if wait_for_port localhost 5432 120; then success "Postgres ready"; else error "Postgres not reachable"; exit 1; fi

  info "Waiting for Redis (6379) to be ready..."
  if wait_for_port localhost 6379 60; then success "Redis ready"; else error "Redis not reachable"; exit 1; fi

  info "Waiting for MinIO health endpoint..."
  if wait_for_http "http://localhost:9000/minio/health/ready" 120; then success "MinIO ready"; else error "MinIO not healthy"; exit 1; fi
}

ensure_s3_bucket() {
  section "Ensuring S3 bucket exists (via MinIO mc)"
  local bucket="${LOCAL_S3_BUCKET:-$DEFAULT_S3_BUCKET}"
  local user="${MINIO_ROOT_USER:-$DEFAULT_MINIO_USER}"
  local pass="${MINIO_ROOT_PASSWORD:-$DEFAULT_MINIO_PASSWORD}"

  info "Creating bucket '$bucket' if it does not exist"
  docker run --rm --network localstack_net --entrypoint /bin/sh minio/mc:latest -c "\
    mc alias set local http://minio:9000 $user $pass >/dev/null 2>&1 && \
    (mc ls local/$bucket >/dev/null 2>&1 || mc mb -p local/$bucket) && \
    echo Bucket ensured"
  success "Bucket ensured: $bucket"
}

run_prisma() {
  section "Running Prisma migrations and seed (if present)"
  if [[ -f "$REPO_ROOT/prisma/schema.prisma" ]]; then
    if command -v pnpm >/dev/null 2>&1; then
      info "Applying migrations..."
      pnpm dlx prisma migrate deploy
      info "Seeding database..."
      pnpm dlx prisma db seed || warn "Prisma seed not configured or failed"
      success "Prisma migration/seed complete"
    else
      warn "pnpm not found. Skipping Prisma steps."
    fi
  else
    info "No prisma/schema.prisma found. Skipping Prisma."
  fi
}

verify_health() {
  section "Verifying health endpoints"
  # Verify infra
  if wait_for_http "http://localhost:9000/minio/health/ready" 5; then
    success "MinIO health OK"
  else
    warn "MinIO health check failed"
  fi
  # postgres and redis checked earlier via ports
  success "Infrastructure is up."
}

main() {
  section "One-command local bootstrap"
  check_node_pnpm
  copy_env_examples
  hydrate_env_secrets
  setup_infra_files
  start_infra
  ensure_s3_bucket
  run_prisma
  verify_health
  section "All done!"
  echo "Next steps:"
  echo "  1) pnpm dev   # start app and services (if present). For this repo, serves static web."
  echo "  2) pnpm infra:down   # to stop infrastructure"
}

# Allow sub-commands (e.g., --db-migrate) to be added later if needed
if [[ "${1:-}" == "--help" ]]; then
  echo "Usage: scripts/setup-local.sh"
  echo "Bootstraps the local environment."
  exit 0
fi

main
