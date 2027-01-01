#!/bin/bash
# Puts one version on the real server, looks after it, and puts the old one back by itself if it is not well.
#   release.sh go     from the unpacked package, as root. AWS starts it, never a person by hand
#   release.sh back   puts the version from before back
set -euo pipefail
BASE="${ZERO_BASE:-/opt/thezeroapp}" CONF="${ZERO_CONF:-/etc/thezeroapp}" NUMBERS="${ZERO_NUMBERS:-/var/lib/thezeroapp/numbers}"
WAIT="${ZERO_WAIT:-90}" LOOK="${ZERO_LOOK:-180}" PAUSE="${ZERO_PAUSE:-5}" ROOM="${ZERO_ROOM:-3000000}" APP=http://127.0.0.1:8787
. "$CONF/server.env"
export AWS_DEFAULT_REGION="$REGION"
STARTED="$(date +%s)" VERSION="" COMMIT="" COMMITTED=0 KIND="planned" BROKE=0

tell() { aws sns publish --topic-arn "$TOPIC" --subject "$1" --message "$2" >/dev/null || echo "The email could not be sent."; }
record() { # well, back or stopped, and why
  printf '{"version":"%s","commit":"%s","committedAt":%s,"startedAt":%s,"endedAt":%s,"kind":"%s","result":"%s","brokenSeconds":%s,"why":"%s"}\n' \
    "$VERSION" "$COMMIT" "$COMMITTED" "$STARTED" "$(date +%s)" "$KIND" "$1" "$BROKE" "$2" >> "$NUMBERS/releases.jsonl"
  chmod 644 "$NUMBERS/releases.jsonl"
  echo "$VERSION: $1. $2"; tell "TheZeroApp $VERSION: $1" "$2"
}
stop() { record stopped "$1"; exit 1; }
healthy() { curl -fsS -o /dev/null --max-time 5 "$APP/health" && curl -fsS -o /dev/null --max-time 5 "$APP/health?worker"; }
become_healthy() { local end=$(($(date +%s) + WAIT)); while [ "$(date +%s)" -lt "$end" ]; do healthy 2>/dev/null && return 0; sleep "$PAUSE"; done; return 1; }
stay_healthy() { # three bad looks in a row are enough
  local end=$(($(date +%s) + LOOK)) bad=0
  while [ "$(date +%s)" -lt "$end" ]; do if healthy 2>/dev/null; then bad=0; else bad=$((bad + 1)); [ "$bad" -ge 3 ] && return 1; fi; sleep "$PAUSE"; done
}
use() { ln -sfn "$1" "$BASE/current.new"; mv -Tf "$BASE/current.new" "$BASE/current"; [ ! -f "$1/worker/meaning.ts" ] || systemctl restart thezeroapp-ai; systemctl restart thezeroapp-worker thezeroapp-server; }

exec 9> "$BASE/lock"; flock -n 9 || { echo "Another release is running."; exit 1; }
OLD="$(readlink -f "$BASE/current" 2>/dev/null || true)"; [ -d "$OLD" ] || OLD=""

if [ "${1:-}" = back ]; then
  TO="$(readlink -f "$BASE/previous" 2>/dev/null || true)"
  [ -n "$TO" ] && [ -d "$TO" ] && [ "$TO" != "$OLD" ] || { echo "There is no version from before."; exit 1; }
  VERSION="$(basename "$TO")" KIND=repair COMMITTED="$STARTED"
  use "$TO"; ln -sfn "$OLD" "$BASE/previous"
  become_healthy || stop "Put back by hand, but it is not well either. Look at it now."
  record well "Put back by hand, from $(basename "$OLD")."; exit 0
fi
[ "${1:-}" = go ] || { echo "Say go or back."; exit 2; }

FROM="$(cd "$(dirname "$0")/../.." && pwd)"
field() { node -e 'console.log(JSON.parse(require("fs").readFileSync(0, "utf8"))[process.argv[1]] ?? "")' "$1" < "$FROM/release.json"; }
VERSION="$(field version)" COMMIT="$(field commit)" COMMITTED="$(field committedAt)" KIND="$(field kind)"
[[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && "$COMMIT" =~ ^[0-9a-f]{7,40}$ && "$COMMITTED" =~ ^[0-9]+$ && "$KIND" =~ ^(planned|repair)$ ]] || { echo "release.json is not right."; exit 1; }
NEW="$BASE/releases/$VERSION"
[ ! -e "$NEW" ] || stop "This version was here before. Use a new number."
[ "$(df --output=avail -k "$BASE" | tail -1)" -ge "$ROOM" ] || stop "Less than 3 GB is free. Nothing was touched."
bash "$FROM/ops/server/settings.sh" || stop "The settings are not complete. Nothing was touched."
cp -r "$FROM" "$NEW"; chmod -R u=rwX,go=rX "$NEW"

# The database first. New things only, so the old version goes on working while this runs, and afterwards too.
owner() { (cd "$NEW" && runuser -u postgres -- env "OWNER_DATABASE_URL=postgres://postgres@/thezeroapp?host=/var/run/postgresql" node ops/change-database.mjs "$@"); }
TODO="$(owner --look)" || { rm -rf "$NEW"; stop "The list of database changes is not right. Nothing was touched."; }
echo "$TODO"
if [ "$TODO" != "Nothing to change" ]; then
  [ -z "$OLD" ] || "$BASE/copies.sh" before || { rm -rf "$NEW"; stop "No safety copy could be made. Nothing was touched."; }
  owner || { rm -rf "$NEW"; stop "A database change did not work. The old version goes on."; }
fi
runuser -u postgres -- psql -qX -v ON_ERROR_STOP=1 -d thezeroapp -f "$NEW/ops/server/watcher.sql" || { rm -rf "$NEW"; stop "The watcher got no permission. The old version goes on."; }

SWITCHED="$(date +%s)"
use "$NEW"
if become_healthy && stay_healthy; then
  [ -z "$OLD" ] || ln -sfn "$OLD" "$BASE/previous"
  systemctl enable -q --now thezeroapp-watch.timer
  # Five versions stay for going back.
  ls -1dt "$BASE"/releases/v* | tail -n +6 | while read -r dir; do [ "$dir" = "$NEW" ] || [ "$dir" = "$OLD" ] || rm -rf "$dir"; done
  record well "Healthy for $LOOK seconds."; exit 0
fi
if [ -z "$OLD" ]; then systemctl stop thezeroapp-server thezeroapp-worker; rm -f "$BASE/current"; stop "The first version is not well, and there is no older one. Look at: journalctl -u thezeroapp-server -n 50"; fi
use "$OLD"
if become_healthy; then BROKE=$(($(date +%s) - SWITCHED)); record back "It was not well, so $(basename "$OLD") runs again."; else
  BROKE=$(($(date +%s) - SWITCHED)); record back "It was not well, and $(basename "$OLD") is not well either. LOOK AT IT NOW."; fi
exit 1
