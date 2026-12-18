#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

if [ "${1:-}" = "--frontend-only" ]; then
  echo "Dang khoi dong Frontend (che do mock doc lap) tai http://localhost:3000 ..."
  exec npm --prefix frontend run dev
fi

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  echo "[1/3] Dang khoi dong MySQL (Docker)..."
  docker compose up -d mysql
fi

echo "[2/3] Dang khoi dong Backend Spring Boot (http://localhost:8080/api/v1)..."
(cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev) &
BACKEND_PID=$!

cleanup() {
  if kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    echo "Dang dung Backend (PID $BACKEND_PID)..."
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

echo "[3/3] Dang khoi dong Frontend Vite (http://localhost:3000)..."
npm --prefix frontend run dev
