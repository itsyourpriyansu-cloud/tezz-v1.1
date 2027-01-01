#!/bin/bash
# Copies of the database, photos and certificates, and the way back. As root.
#   copies.sh before      a quick safety copy, before a release changes the database
#   copies.sh night       the copy of the night: everything on Sunday, otherwise what is new
#   copies.sh files       photos, videos and certificates
#   copies.sh practise    opens the newest copy beside the real database, counts, and closes it again
#   copies.sh bring-back  puts the newest copy in place of the database. Only on a new or broken server
set -euo pipefail
CONF=/etc/thezeroapp DATA=/var/lib/thezeroapp BIN=/usr/lib/postgresql/18/bin
. "$CONF/server.env"
export AWS_DEFAULT_REGION="$REGION"
STARTED="$(date +%s)"
pg() { runuser -u postgres -- "$@"; }
record() { printf '{"at":%s,"kind":"%s","seconds":%s%s}\n' "$(date +%s)" "$1" "$(($(date +%s) - STARTED))" "${2:-}" >> "$DATA/numbers/copies.jsonl"; chmod 644 "$DATA/numbers/copies.jsonl"; }
newest() { pg psql -qXAt "$@" -d thezeroapp -c "select count(*) from stores" -c "select count(*) from orders" -c "select coalesce(extract(epoch from max(at)), 0)::bigint from beats" | paste -sd' '; }

case "${1:-}" in
before) pg pgbackrest --stanza=main --type=incr backup; record before ;;
night) pg pgbackrest --stanza=main --type="$([ "$(date +%u)" = 7 ] && echo full || echo diff)" backup; record night ;;
files)
  for folder in photos videos; do
    # An empty folder would empty the copy too. On a new server that is a mistake, not a wish.
    [ -z "$(ls -A "$DATA/$folder")" ] || aws s3 sync --only-show-errors --delete "$DATA/$folder" "s3://$BUCKET/files/$folder"
  done
  aws s3 sync --only-show-errors /var/lib/caddy "s3://$BUCKET/files/caddy"
  record files ;;
practise)
  DIR="$DATA/practise"; rm -rf "$DIR"; install -d -o postgres -g postgres -m 700 "$DIR" "$DIR/data" "$DIR/socket"
  trap 'pg "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
  pg pgbackrest --stanza=main --pg1-path="$DIR/data" --archive-mode=off restore
  pg "$BIN/pg_ctl" -D "$DIR/data" -w -t 1800 -l "$DIR/log" -o "-c config_file=/etc/postgresql/18/main/postgresql.conf -c data_directory=$DIR/data -c external_pid_file= -c shared_buffers=64MB -c archive_mode=off -c unix_socket_directories=$DIR/socket -p 5440" start
  read -r SHOPS ORDERS LAST < <(newest -h "$DIR/socket" -p 5440)
  read -r SHOPS_NOW ORDERS_NOW _ < <(newest)
  BEHIND=$((STARTED - LAST))
  echo "Copy: $SHOPS shops, $ORDERS orders. Real: $SHOPS_NOW shops, $ORDERS_NOW orders. The copy is $BEHIND seconds behind."
  [ "$SHOPS" -gt 0 ] && [ "$BEHIND" -lt 1800 ] || { echo "STOP. The copy opens, but it is empty or too old."; exit 1; }
  record practise ",\"shops\":$SHOPS,\"orders\":$ORDERS,\"behind\":$BEHIND" ;;
bring-back)
  echo "This replaces the database on THIS server with the newest copy. Type BRING BACK:"; read -r word; [ "$word" = "BRING BACK" ] || { echo "Nothing was done."; exit 1; }
  systemctl stop thezeroapp-server thezeroapp-worker 2>/dev/null || true
  systemctl stop postgresql@18-main
  pg pgbackrest --stanza=main --delta restore
  systemctl start postgresql@18-main
  for _ in $(seq 360); do [ "$(pg psql -qXAt -d postgres -c 'select pg_is_in_recovery()' 2>/dev/null)" = f ] && break; sleep 5; done
  for folder in photos videos; do aws s3 sync --only-show-errors "s3://$BUCKET/files/$folder" "$DATA/$folder"; chown -R app_user:app_user "$DATA/$folder"; done
  systemctl stop caddy; aws s3 sync --only-show-errors "s3://$BUCKET/files/caddy" /var/lib/caddy; chown -R caddy:caddy /var/lib/caddy; systemctl start caddy
  read -r SHOPS ORDERS _ < <(newest); echo "Back: $SHOPS shops, $ORDERS orders. Now run the release again on GitHub." ;;
*) echo "Say before, night, files, practise or bring-back."; exit 2 ;;
esac
