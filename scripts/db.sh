#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -t 1 ]]; then
  BOLD='\033[1m'; RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[0;33m'; BLUE='\033[0;34m'; NC='\033[0m'
else
  BOLD=''; RED=''; GREEN=''; YELLOW=''; BLUE=''; NC=''
fi

info()    { echo -e "${BLUE}➤${NC} $*"; }
success() { echo -e "${GREEN}✔${NC} $*"; }
warn()    { echo -e "${YELLOW}⚠${NC} $*"; }
error()   { echo -e "${RED}✖${NC} $*" 1>&2; }

cmd="${1:-}"
if [[ -z "$cmd" ]]; then
  echo "Usage: scripts/db.sh [migrate|seed]"; exit 1
fi

if [[ ! -f "$REPO_ROOT/prisma/schema.prisma" ]]; then
  warn "No prisma/schema.prisma found. Skipping DB $cmd."
  exit 0
fi

if command -v corepack >/dev/null 2>&1; then corepack enable >/dev/null 2>&1 || true; corepack prepare pnpm@latest --activate >/dev/null 2>&1 || true; fi
if ! command -v pnpm >/dev/null 2>&1; then
  warn "pnpm not found. Attempting to continue with npx."
fi

case "$cmd" in
  migrate)
    info "Applying Prisma migrations (deploy)"
    if command -v pnpm >/dev/null 2>&1; then pnpm dlx prisma migrate deploy; else npx prisma migrate deploy; fi
    ;;
  seed)
    info "Seeding database"
    if command -v pnpm >/dev/null 2>&1; then pnpm dlx prisma db seed || warn "Prisma seed not configured"; else npx prisma db seed || warn "Prisma seed not configured"; fi
    ;;
  *)
    error "Unknown command: $cmd"
    exit 1
    ;;
fi

success "DB $cmd complete"
