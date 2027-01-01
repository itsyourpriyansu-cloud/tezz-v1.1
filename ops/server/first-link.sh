#!/bin/bash
# Makes one sign-in link for a tester we know, without a code on WhatsApp. As root, on the server:
#   sudo bash /opt/thezeroapp/current/ops/server/first-link.sh seller     or desk, after desk-person.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
# Asked for here, because the server writes every command with sudo into its log, and a number does not belong there.
read -rp "The number, like +919812345678: " FIRST_LINK_PHONE
set -a                                                           # the keys go through the environment, never through the command line
. /etc/thezeroapp/app.env
set +a
export FIRST_LINK_PHONE NODE_ENV=production DATABASE_URL=unused PHOTO_FOLDER=unused OWNER_DATABASE_URL="postgres://postgres@/thezeroapp?host=/var/run/postgresql"
cd "$(dirname "$0")/../.."
runuser -u postgres -- node ops/server/first-link.ts "${1:-}"
