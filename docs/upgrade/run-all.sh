#!/bin/bash
# Runs the named checks three at a time, or every check when none are named.
# "name:390" limits a check to one viewport width.
# A failure runs once more alone, so an overloaded machine is told apart from a fault.
cd "$(dirname "$0")" || exit 1
export PYTHON="${PYTHON:-python3}" PLAYWRIGHT_BROWSERS_PATH="$PWD/browsers"
export LOGS="${LOGS:-$(mktemp -d)}"
mkdir -p "$LOGS"
curl -s -m 3 -o /dev/null http://127.0.0.1:8472/ || { nohup python3 -m http.server 8472 --bind 127.0.0.1 --directory ../../outputs >/dev/null 2>&1 & sleep 1; }

if [ "$1" = --one ]; then
  name="${2%%:*}"; width=""; flag=""
  [ "$name" = "$2" ] || width="${2#*:}"
  [ "$name" = check ] && flag=--strict-types
  log="$LOGS/${2/:/-}.log"
  if WIDTHS="$width" node "$name.cjs" $flag >"$log" 2>&1; then echo "ok   $2"; exit 0; fi
  echo "FAIL $2"; tail -8 "$log" | cut -c1-240; exit 1
fi

[ $# -gt 0 ] || set -- regression:390 regression:820 regression:1440 surfaces layer planner capture check connect sync sync-load notify demos merged touch looks fonts signatures focus file-open tasks timework academic review data compat chaos monkey load usability reopen keyboard offline desk
printf '%s\n' "$@" | xargs -P 3 -n 1 ./run-all.sh --one | tee "$LOGS/summary.txt"
status=0
for name in $(sed -n 's/^FAIL \([a-z:0-9-]*\)$/\1/p' "$LOGS/summary.txt"); do
  echo "alone:"; ./run-all.sh --one "$name" || status=1
done
echo "logs in $LOGS"
exit $status
