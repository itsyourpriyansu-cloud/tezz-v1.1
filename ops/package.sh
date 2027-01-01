#!/bin/bash
# Makes the one file that goes to the server: the app, its one dependency, and the running tools. No tests, no documents, nothing of a demo.
#   ops/package.sh v1.2.0 planned out.tgz
set -euo pipefail
VERSION="$1" KIND="$2" OUT="$3"
[[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && "$KIND" =~ ^(planned|repair)$ ]] || { echo "Say a version like v1.2.0, and planned or repair."; exit 2; }
DIR="$(mktemp -d)"; trap 'rm -rf "$DIR"' EXIT
mkdir -p "$DIR/db" "$DIR/ops"
cp -r server.ts src worker web package.json package-lock.json "$DIR/"
cp -r db/changes "$DIR/db/"; cp -r ops/change-database.mjs ops/server ops/numbers "$DIR/ops/"
(cd "$DIR" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null)
printf '{"version":"%s","kind":"%s","commit":"%s","committedAt":%s}\n' "$VERSION" "$KIND" "$(git rev-parse HEAD)" "$(git show -s --format=%ct HEAD)" > "$DIR/release.json"
node ops/check-release.mjs package "$DIR"
tar -czf "$OUT" --owner=0 --group=0 -C "$DIR" .
echo "$OUT: $(($(wc -c < "$OUT") / 1024)) KB"
