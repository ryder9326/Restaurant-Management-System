#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "=== Restaurant Management System - Cai dat nhanh ==="

for cmd in java node npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Loi: Thieu '$cmd'. Vui long cai dat JDK 21+ va Node.js 20+." >&2
    exit 1
  fi
done

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
  echo "[OK] Da tao .env tu .env.example"
fi

if [ ! -f "frontend/.env.local" ] && [ -f "frontend/.env.example" ]; then
  cp "frontend/.env.example" "frontend/.env.local"
  echo "[OK] Da tao frontend/.env.local tu frontend/.env.example"
fi

echo "[1/3] Dang cai dat thu vien Frontend..."
npm --prefix frontend install

echo "[2/3] Dang chuan bi dependencies Backend..."
chmod +x backend/mvnw
(cd backend && ./mvnw test-compile)

echo "[3/3] Kiem tra Docker MySQL..."
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  docker compose up -d mysql
  echo "[OK] MySQL container 'restaurant-mysql' da san sang tai localhost:3306"
else
  echo "[INFO] Docker chua chay hoac chua cai. Ban co the dung MySQL 8 cuc bo (user: root, pass: 123456)."
fi

echo ""
echo "Hoan tat cai dat! Chay './dev.sh' de khoi dong he thong."
