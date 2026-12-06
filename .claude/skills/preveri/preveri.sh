#!/usr/bin/env bash
# Zažene iste preverbe kot CI (lint, typecheck/build, test) za backend in frontend.
# Uporaba: .claude/skills/preveri/preveri.sh [backend|frontend|vse]   (privzeto: vse)
set -u

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
TARGET="${1:-vse}"
FAILED=()
PASSED=()

run() {
  local name="$1" dir="$2"
  shift 2
  echo
  echo "==> [$name] $*"
  if (cd "$ROOT/$dir" && "$@"); then
    PASSED+=("$name")
  else
    FAILED+=("$name")
  fi
}

ensure_db() {
  if ! (cd "$ROOT" && docker compose exec -T db pg_isready -U drinkexchange >/dev/null 2>&1); then
    echo "==> Zaganjam PostgreSQL (docker compose up -d)"
    (cd "$ROOT" && docker compose up -d) || { echo "Docker ni dosegljiv – testi backenda bodo padli."; return; }
    for _ in $(seq 1 30); do
      (cd "$ROOT" && docker compose exec -T db pg_isready -U drinkexchange >/dev/null 2>&1) && return
      sleep 1
    done
    echo "PostgreSQL se ni zagnal v 30 s."
  fi
}

if [[ "$TARGET" == "backend" || "$TARGET" == "vse" ]]; then
  ensure_db
  run "backend lint" backend npm run lint
  run "backend typecheck" backend npm run typecheck
  run "backend build" backend npm run build
  run "backend test" backend npm test
fi

if [[ "$TARGET" == "frontend" || "$TARGET" == "vse" ]]; then
  run "frontend lint" frontend npm run lint
  run "frontend build" frontend npm run build
  run "frontend test" frontend npm test
fi

echo
echo "================ POVZETEK ================"
for p in "${PASSED[@]+"${PASSED[@]}"}"; do echo "  OK    $p"; done
for f in "${FAILED[@]+"${FAILED[@]}"}"; do echo "  PADLO $f"; done
[[ ${#FAILED[@]} -eq 0 ]]
