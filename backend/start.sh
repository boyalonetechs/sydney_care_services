#!/usr/bin/env bash
set -Eeuo pipefail

BACKEND_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$BACKEND_DIR"

if ! command -v cargo >/dev/null 2>&1 && [[ -f "$HOME/.cargo/env" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.cargo/env"
fi

if ! command -v cargo >/dev/null 2>&1; then
  echo "error: cargo was not found. Install Rust or add cargo to PATH." >&2
  exit 1
fi

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "Starting PostgreSQL..."
  docker compose up -d --wait db
else
  echo "Docker Compose is unavailable; using the PostgreSQL server from DATABASE_URL."
fi

echo "Building backend binaries..."
cargo build --bins

if [[ "${1:-}" == "--seed" ]]; then
  echo "Seeding baseline data..."
  ./target/debug/sydney-care-seed
fi

api_pid=""
worker_pid=""
cleanup() {
  local status=$?
  trap - EXIT INT TERM
  for pid in "$api_pid" "$worker_pid"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait "$api_pid" "$worker_pid" 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT INT TERM

./target/debug/sydney-care-api &
api_pid=$!
./target/debug/sydney-care-worker &
worker_pid=$!

echo "Backend started: API http://127.0.0.1:8080 + email worker. Press Ctrl+C to stop."

set +e
wait -n "$api_pid" "$worker_pid"
status=$?
set -e
echo "A backend process exited (status $status). Shutting the other process down." >&2
exit "$status"
