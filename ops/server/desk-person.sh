#!/bin/bash
# Lets one person in to our own desk. As root, on the server:
#   sudo bash /opt/thezeroapp/current/ops/server/desk-person.sh +919812345678 act       act decides, look only reads
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
set -a                                                           # the keys go through the environment, never through the command line
. /etc/thezeroapp/app.env
set +a
export NODE_ENV=production DATABASE_URL=unused PHOTO_FOLDER=unused OWNER_DATABASE_URL="postgres://postgres@/thezeroapp?host=/var/run/postgresql"
cd "$(dirname "$0")/../.."
runuser -u postgres -- node ops/server/desk-person.ts "${1:-}" "${2:-}"
