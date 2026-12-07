#!/usr/bin/env bash
# Pull the latest images and restart. Migrations run first, automatically.
# Usage: cd /opt/chowrun && sudo ./update.sh
set -euo pipefail
cd "$(dirname "$0")"
docker compose pull
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
docker compose ps
