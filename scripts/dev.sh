#!/usr/bin/env bash
set -Eeuo pipefail

# Dev orchestrator: starts API, Web, and blueprint service concurrently (if present),
# with log tailing and port checks. Falls back to serving static HTML if no app found.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$REPO_ROOT/.logs"
mkdir -p "$LOG_DIR"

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

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    error "Required command '$1' not found in PATH."
    return 1
  fi
}

wait_for_port() {
  local host="$1"; local port="$2"; local max_wait="${3:-120}"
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

PIDS=()
cleanup() {
  echo ""
  section "Shutting down dev processes"
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" >/dev/null 2>&1; then
      kill "$pid" >/dev/null 2>&1 || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  success "Stopped."
}
trap cleanup EXIT INT TERM

start_service() {
  local name="$1"; shift
  local cmd="$*"
  local log="$LOG_DIR/${name}.log"
  : >"$log"
  info "Starting $name: $cmd"
  bash -lc "$cmd" >>"$log" 2>&1 &
  local pid=$!
  PIDS+=("$pid")
  echo "$pid" > "$LOG_DIR/${name}.pid"
}

start_if_dir() {
  local name="$1"; local dir="$2"; local port="$3"; local cmd="$4"
  if [[ -f "$dir/package.json" ]]; then
    start_service "$name" "cd '$dir' && pnpm install --silent && $cmd"
    if [[ -n "$port" ]]; then
      info "Waiting for $name on port $port..."
      if wait_for_port localhost "$port" 180; then success "$name is listening on $port"; else warn "$name did not open port $port in time"; fi
    fi
  else
    warn "$name not found at $dir (skipping)"
  fi
}

serve_static_if_needed() {
  # If no web dir, serve static HTML from repo root
  if [[ ! -f "$REPO_ROOT/web/package.json" && ! -f "$REPO_ROOT/apps/web/package.json" ]]; then
    local port="${DEV_PORT:-5173}"
    local log="$LOG_DIR/web-static.log"
    if command -v python3 >/dev/null 2>&1; then
      start_service "web-static" "cd '$REPO_ROOT' && python3 -m http.server $port"
      info "Waiting for static server on $port..."
      if wait_for_port localhost "$port" 20; then success "Static web available at http://localhost:$port"; fi
    elif command -v python >/dev/null 2>&1; then
      start_service "web-static" "cd '$REPO_ROOT' && python -m SimpleHTTPServer $port"
      info "Waiting for static server on $port..."
      if wait_for_port localhost "$port" 20; then success "Static web available at http://localhost:$port"; fi
    else
      warn "Python not found, cannot serve static HTML automatically. Open packages2.html directly in your browser."
    fi
  fi
}

main() {
  section "Starting local development environment"

  # Ensure pnpm if any Node apps are present
  if [[ -f "$REPO_ROOT/package.json" || -f "$REPO_ROOT/apps/web/package.json" || -f "$REPO_ROOT/web/package.json" || -f "$REPO_ROOT/api/package.json" || -f "$REPO_ROOT/apps/api/package.json" ]]; then
    if command -v corepack >/dev/null 2>&1; then corepack enable >/dev/null 2>&1 || true; corepack prepare pnpm@latest --activate >/dev/null 2>&1 || true; fi
    if ! command -v pnpm >/dev/null 2>&1; then warn "pnpm not found. Attempting to continue, but Node apps may not start."; fi
  fi

  # Try to start conventional services if present
  start_if_dir "api" "$REPO_ROOT/apps/api" 3001 "pnpm dev"
  start_if_dir "api" "$REPO_ROOT/api" 3001 "pnpm dev"
  start_if_dir "web" "$REPO_ROOT/apps/web" 3000 "pnpm dev"
  start_if_dir "web" "$REPO_ROOT/web" 3000 "pnpm dev"
  start_if_dir "blueprint" "$REPO_ROOT/services/blueprint" 4000 "pnpm dev"

  serve_static_if_needed

  section "Tailing logs (Ctrl+C to stop)"
  for f in "$LOG_DIR"/*.log; do
    [[ -e "$f" ]] || continue
    echo "— $(basename "$f") —"
    # Print first lines of each log for context
    head -n 2 "$f" || true
  done
  echo ""
  # Tail all logs in background; keep main process alive
  ( tail -n +1 -F "$LOG_DIR"/*.log 2>/dev/null & wait )
}

main
