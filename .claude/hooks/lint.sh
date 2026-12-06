#!/usr/bin/env bash
file=$(jq -r '.tool_input.file_path')

case "$file" in
  */backend/*.ts) cd "$CLAUDE_PROJECT_DIR/backend" ;;
  */frontend/*.ts | */frontend/*.tsx) cd "$CLAUDE_PROJECT_DIR/frontend" ;;
  *) exit 0 ;;
esac

npx eslint --fix "$file" >&2 || exit 2
