#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# ── colours ──────────────────────────────────────────
green()  { printf '\033[0;32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[0;33m%s\033[0m\n' "$*"; }
red()    { printf '\033[0;31m%s\033[0m\n' "$*"; }

# ── node version ────────────────────────────────────
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
  nvm use --delete-prefix 2>/dev/null || nvm use default 2>/dev/null || true
fi

NODE_MAJOR=$(node -e 'console.log(process.versions.node.split(".")[0])')
if [ "$NODE_MAJOR" -lt 20 ]; then
  red "Node.js >= 20 is required (found $(node --version)). Install via: nvm install 22"
  exit 1
fi

# ── preflight ────────────────────────────────────────
if ! command -v docker &>/dev/null; then
  red "Docker is required but not found. Install it first."
  exit 1
fi

if [ ! -f .env ]; then
  yellow "No .env file found — copying from .env.example"
  cp .env.example .env
fi

# ── dependencies ─────────────────────────────────────
if [ ! -d node_modules ]; then
  green "Installing dependencies..."
  npm install
fi

# ── database ─────────────────────────────────────────
green "Starting PostgreSQL..."
if docker container inspect discovery-dojo-db &>/dev/null; then
  # Container exists — ensure it's running
  if ! docker inspect --format='{{.State.Running}}' discovery-dojo-db 2>/dev/null | grep -q true; then
    docker start discovery-dojo-db
  fi
  green "PostgreSQL container already running"
else
  docker compose up -d --wait 2>/dev/null || docker compose up -d
fi

# Wait for Postgres to accept connections
for i in $(seq 1 15); do
  if docker exec discovery-dojo-db pg_isready -U dojo &>/dev/null; then
    break
  fi
  if [ "$i" -eq 15 ]; then
    red "Postgres failed to become ready"
    exit 1
  fi
  sleep 1
done

# ── prisma ───────────────────────────────────────────
green "Running migrations..."
npx prisma migrate dev

# ── warnings ─────────────────────────────────────────
if ! grep -q 'ANTHROPIC_API_KEY=.\+' .env 2>/dev/null; then
  yellow "⚠  ANTHROPIC_API_KEY is not set in .env — Claude API calls will fail"
fi

# ── start ────────────────────────────────────────────
green "Starting dev server on http://localhost:3000"
exec npm run dev
