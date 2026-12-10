#!/usr/bin/env bash
# Run the shopper simulation against the running stack, then score and report.
#
#   bash test/run_simulation.sh                 # 50 people (default)
#   bash test/run_simulation.sh --people 80     # any simulate_shoppers.py option
#
# Needs: `docker compose up` running, python3 on the VM, ADMIN_EMAIL and
# ADMIN_PASSWORD in the project .env (the admin account must exist).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_URL="${SIM_BASE_URL:-http://127.0.0.1:8000}"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required (sudo apt install -y python3)." >&2
  exit 1
fi
if ! curl -fsS "$BASE_URL/health/" >/dev/null 2>&1; then
  echo "The API is not answering at $BASE_URL/health/." >&2
  echo "Start the stack first:  cd $ROOT && docker compose up -d --build" >&2
  exit 1
fi

cd "$ROOT"
python3 test/simulate_shoppers.py --base-url "$BASE_URL" "$@"
