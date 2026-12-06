#!/usr/bin/env bash

cd "$(dirname "$0")/../../.." || exit 1
target="${1:-vse}"
failed=""

check() {
  local dir="$1"; shift
  echo -e "\n==> [$dir] $*"
  (cd "$dir" && "$@") || failed="$failed\n  PADLO  $dir: $*"
}

if [[ "$target" != "frontend" ]]; then
  docker compose up -d --wait db
  check backend npm run lint
  check backend npm run typecheck
  check backend npm run build
  check backend npm test
fi

if [[ "$target" != "backend" ]]; then
  check frontend npm run lint
  check frontend npm run build
  check frontend npm test
fi

if [[ -n "$failed" ]]; then
  echo -e "\n==> Nekaj je padlo:$failed"
  exit 1
fi
echo -e "\n==> Vse preverbe so uspele."
