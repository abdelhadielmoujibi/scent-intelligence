#!/usr/bin/env bash
# Remove all simulated shoppers, sessions, orders and carts; restore stock.
#
#   bash test/cleanup.sh          # dry run: shows what would be deleted
#   bash test/cleanup.sh --yes    # really delete
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
docker compose exec -T web python manage.py delete_simulation_data "$@"
