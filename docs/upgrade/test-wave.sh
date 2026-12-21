#!/bin/bash
cd "$(dirname "$0")" || exit 1
set -e
for name in "$@"; do
  node "$name.cjs" >"$name.log" 2>&1 || { tail -25 "$name.log";exit 1; }
  echo "$name passed"
done
