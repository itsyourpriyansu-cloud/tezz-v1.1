#!/bin/bash
# Prepares one Ubuntu 24.04 server for the real site. The release runs it by itself on a new server, and again whenever this file changed.
# Safe to run again. It never deletes data, and it stops when copies of an older database are waiting to be brought back.
#   sudo bash ops/server/setup.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
FROM="$(cd "$(dirname "$0")/../.." && pwd)" BASE=/opt/thezeroapp AI=/opt/thezeroapp-ai CONF=/etc/thezeroapp DATA=/var/lib/thezeroapp
. "$CONF/server.env"                                             # REGION, BUCKET, TOPIC, DOMAIN: written by the AWS template
export DEBIAN_FRONTEND=noninteractive AWS_DEFAULT_REGION="$REGION"

# ───────── programs: PostgreSQL 18, pgBackRest, Node 24, Caddy ─────────
apt-get update -q
apt-get install -yq curl ca-certificates gnupg jq libgomp1 postgresql-common python3-numpy unattended-upgrades
[ -e /usr/lib/postgresql/18/bin/initdb ] || { /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y; apt-get install -yq postgresql-18; }
apt-get install -yq pgbackrest
case "$(node -v 2>/dev/null || true)" in v24.*) ;; *)
  curl -fsSL https://deb.nodesource.com/setup_24.x -o /tmp/node.sh; bash /tmp/node.sh; apt-get install -yq nodejs ;;
esac
if ! command -v caddy >/dev/null; then
  curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q; apt-get install -yq caddy
fi
# Security updates of Ubuntu come by themselves. A restart they need happens at 4:00 at night in India.
printf 'Unattended-Upgrade::Automatic-Reboot "true";\nUnattended-Upgrade::Automatic-Reboot-Time "22:30";\n' > /etc/apt/apt.conf.d/52thezeroapp
if [ ! -e /swapfile ]; then fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile; echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi

# ───────── our own small models, checked by fingerprint. Only when this release has the part that uses them ─────────
if [ -f "$FROM/worker/meaning.ts" ]; then
get() { # address, fingerprint, file
  echo "$2  $3" | sha256sum -c --status 2>/dev/null && return
  curl -fsSL --retry 3 -o "$3.part" "$1"; echo "$2  $3.part" | sha256sum -c --quiet; mv "$3.part" "$3"
}
install -d -m 755 "$AI" "$AI/llama"
get https://github.com/ggml-org/llama.cpp/releases/download/b13646/llama-b13646-bin-ubuntu-x64.tar.gz 4cee7443154a78480f0ffab06b583cd0cdcd62677d9ab16bade41e4936dd7d1f "$AI/llama.tar.gz"
get https://huggingface.co/altslate/indic-embed-small-GGUF/resolve/c93cb7aad7a3c2234f0b3731430d9db91d0099b2/indic-embed-small-Q8_0.gguf c85c63290ce9dd688f47fdbaa120cb3e025bb941593b3f65da45b71d42c69a6e "$AI/meaning.gguf"
get https://huggingface.co/altslate/indic-chat-lid-small-GGUF/resolve/ea8e9d91e24d639bafde4bd962c7fb66c4072ea3/indic-chat-lid-small-Q8_0.gguf ebf37e6a7ec2a167520b1d5a1a210164967cd00ba55e12a299d00942de1cd88b "$AI/language.gguf"
tar -xzf "$AI/llama.tar.gz" -C "$AI/llama" --strip-components=1 --no-same-owner
# Hearing the seller's voice.
install -d -m 755 "$AI/whisper"
get https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-ubuntu-x64.tar.gz a6199027fe5b4239c84171d2bca4c0ff44ec86a515494d5a39b237b212d429bd "$AI/whisper.tar.gz"
tar -xzf "$AI/whisper.tar.gz" -C "$AI/whisper" --strip-components=1 --no-same-owner
SPEECH=647ec20918e0bbc6c3c566f3fbd83c999f37e15ff7f5c7d7239f0a3f61449e9f
# The makers give the speech model in another form. It is changed here, once, into the file whisper.cpp reads.
if ! echo "$SPEECH  $AI/speech.bin" | sha256sum -c --status 2>/dev/null; then
  RAW="$(mktemp -d)" SWIFT=https://huggingface.co/Oriserve/Whisper-Hindi2Hinglish-Swift/resolve/cd0d4d013062d542569135460a79025337df1982
  get "$SWIFT/model.safetensors" 235b2a5dfee28f64da3659954f8f644decc82dada8a07971b9a2246ded9594cb "$RAW/model.safetensors"
  get "$SWIFT/config.json" b1cd6668658e95e2c035f6880ead5143feb17d68d25361bee5b0a647e35ebad8 "$RAW/config.json"
  get "$SWIFT/vocab.json" e2aa043ef015641d363d8288e7c241c85e36a5c761fb303598e0710233344387 "$RAW/vocab.json"
  get https://raw.githubusercontent.com/openai/whisper/c5d42560760a05584c1c79546a098287e5a771eb/whisper/assets/mel_filters.npz 7450ae70723a5ef9d341e3cee628c7cb0177f36ce42c44b7ed2bf3325f0f6d4c "$RAW/mel_filters.npz"
  python3 -I "$FROM/worker/speech-model.py" "$RAW" "$RAW/mel_filters.npz" "$RAW/full.bin"
  "$AI/whisper/whisper-quantize" "$RAW/full.bin" "$RAW/speech.bin" q8_0 >/dev/null
  echo "$SPEECH  $RAW/speech.bin" | sha256sum -c --quiet
  mv "$RAW/speech.bin" "$AI/speech.bin"; rm -rf "$RAW"
fi
chmod -R u=rwX,go=rX "$AI"
fi

# ───────── users and folders. Nobody has a password, and nobody can sign in from outside ─────────
for user in app_user watcher; do id "$user" >/dev/null 2>&1 || useradd --system --shell /usr/sbin/nologin "$user"; done
usermod -aG caddy watcher                                        # may read how fast and how well the pages answered
install -d -m 755 "$BASE" "$BASE/releases" "$DATA" "$DATA/page"
install -d -o app_user -g app_user -m 700 "$DATA/photos" "$DATA/videos"
install -d -o watcher -g watcher -m 755 "$DATA/numbers" "$DATA/page"
install -d -m 700 "$CONF"

# ───────── the database: only on this computer, and every change is copied away ─────────
cat > /etc/postgresql/18/main/conf.d/thezeroapp.conf <<'EOF'
listen_addresses = ''                 # only programs on this server, through the socket
max_connections = 40
shared_buffers = 256MB
archive_mode = on
archive_command = 'pgbackrest --stanza=main archive-push %p'
archive_timeout = 300                 # at most 5 minutes of work can be lost
idle_in_transaction_session_timeout = 60000
EOF
# The bucket is private and locked by AWS. There is no password of our own here, because a lost one would make every copy useless.
cat > /etc/pgbackrest.conf <<EOF
[global]
repo1-type=s3
repo1-path=/copies
repo1-s3-bucket=$BUCKET
repo1-s3-region=$REGION
repo1-s3-endpoint=s3.$REGION.amazonaws.com
repo1-s3-key-type=auto
repo1-retention-full-type=time
repo1-retention-full=30
start-fast=y
compress-type=zst

[main]
pg1-path=/var/lib/postgresql/18/main
EOF
chown postgres:postgres /etc/pgbackrest.conf
sql() { runuser -u postgres -- psql -qXAt -v ON_ERROR_STOP=1 "$@"; }
if [ "$(sql -d postgres -c "select count(*) from pg_database where datname = 'thezeroapp'")" = 0 ]; then
  if runuser -u postgres -- pgbackrest info --stanza=main --output=json | jq -e '.[0].backup | length > 0' >/dev/null 2>&1; then
    systemctl restart postgresql@18-main || true
    install -m 755 "$FROM/ops/server/copies.sh" "$BASE/copies.sh"
    echo "STOP. This server is empty, but copies of your shops exist. Bring them back first: sudo $BASE/copies.sh bring-back"; exit 1
  fi
  sql -d postgres -c "create role app_user login" -c "create role watcher login" -c "create database thezeroapp"
fi
systemctl restart postgresql@18-main
runuser -u postgres -- pgbackrest --stanza=main stanza-create
runuser -u postgres -- pgbackrest --stanza=main check            # fails here if a copy cannot be written

# ───────── secrets: kept by AWS, made here once if they are missing ─────────
have() { aws ssm get-parameter --name "$1" >/dev/null 2>&1; }
make() { aws ssm put-parameter --name "$1" --type SecureString --value "$2" >/dev/null; }
# Three keys, so one that leaks does not open everything. Write them down nowhere else: without them no link and no locked thing opens again.
for key in KEY_LINKS KEY_CODES KEY_LOCKS; do have "/thezeroapp/production/$key" || make "/thezeroapp/production/$key" "1:$(openssl rand -hex 32)"; done
have /thezeroapp/ops/password || make /thezeroapp/ops/password "$(openssl rand -hex 16)"
HASH="$(caddy hash-password --plaintext "$(aws ssm get-parameter --name /thezeroapp/ops/password --with-decryption --query Parameter.Value --output text)")"

# ───────── the front door ─────────
# Its own place, so it is there when a release is broken. It looks again by itself.
install -d -m 755 "$BASE/down"
cat > "$BASE/down/index.html" <<'EOF'
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="15">
<title>Back in a moment</title>
<style>
:root { color-scheme: light dark }
body { font: 17px/1.5 system-ui, sans-serif; margin: 20vh auto 0; max-width: 24rem; padding: 0 1.5rem }
</style>
<h1>Back in a moment</h1>
<p>This page does not answer right now. Orders and messages that were sent are safe.</p>
<p>It opens by itself as soon as it works again. You do not have to do anything.</p>
</html>
EOF
cat > /etc/caddy/Caddyfile <<EOF
{
	on_demand_tls {
		ask http://127.0.0.1:8787/internal/domain
	}
}

# What belongs to a whole address. Caddy refuses these two inside a "handle", so the desk takes them on their own.
(site) {
	# The app does not answer, and 20 seconds of waiting did not help.
	handle_errors 502 503 504 {
		header Cache-Control "no-store"
		header Retry-After "15"
		# Two blocks, because Caddy does "rewrite" before "respond", and then /api/ would never match.
		handle /api/* {
			respond "{\"error\":\"BUSY\",\"words\":\"We are back in a moment. Please try again, nothing is done twice.\"}" 503
		}
		handle {
			root * $BASE/down
			rewrite * /index.html
			file_server {
				status 503
			}
		}
	}
	log {
		output file /var/log/caddy/visits.log {
			mode 0640
			roll_size 50MiB
			roll_keep 4
		}
		# Only how fast and how well. Links open orders, so no address, no link and no visitor is written down.
		format filter {
			wrap json
			fields {
				request delete
				resp_headers delete
				user_id delete
			}
		}
	}
}

(app) {
	encode zstd gzip
	header Strict-Transport-Security "max-age=31536000"
	@inside path /internal/*
	respond @inside 404
	@live path /api/live
	log_skip @live
	reverse_proxy 127.0.0.1:8787 {
		lb_try_duration 20s
		lb_try_interval 250ms
	}
}

$DOMAIN, seller.$DOMAIN {
	import site
	import app
}

www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}

desk.$DOMAIN {
	import site
	header X-Robots-Tag "noindex, nofollow"
	handle_path /numbers* {
		basic_auth {
			founder $HASH
		}
		header Cache-Control "no-store"
		root * $DATA/page
		file_server
	}
	handle {
		import app
	}
}

# Sellers' own domains. A certificate is asked for only when our database knows the domain.
https:// {
	tls {
		on_demand
	}
	import site
	import app
}

http:// {
	redir https://{host}{uri} permanent
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
chown caddy:caddy /var/log/caddy/visits.log                      # the check makes it as root, and then Caddy could not open it

# ───────── our programs ─────────
# 169.254.169.254 gives out this server's rights at AWS. The app never needs them, so it cannot ask.
unit() { # name, what it is, command, more lines
  cat > "/etc/systemd/system/thezeroapp-$1.service" <<EOF
[Unit]
Description=TheZeroApp: $2
After=network-online.target postgresql@18-main.service
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
User=app_user
WorkingDirectory=$BASE/current
EnvironmentFile=-$CONF/app.env
ExecStart=/usr/bin/env NODE_ENV=production PORT=8787 BEHIND_PROXY=1 DATABASE_URL=postgres://app_user@/thezeroapp?host=/var/run/postgresql PHOTO_FOLDER=$DATA/photos VIDEO_FOLDER=$DATA/videos LLAMA_SERVER=$AI/llama/llama-server MEANING_FILE=$AI/meaning.gguf LANGUAGE_FILE=$AI/language.gguf WHISPER_SERVER=$AI/whisper/whisper-server SPEECH_FILE=$AI/speech.bin /usr/bin/node $3
Restart=always
RestartSec=2
TimeoutStopSec=30
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ReadWritePaths=$DATA/photos $DATA/videos
IPAddressDeny=169.254.169.254
$4

[Install]
WantedBy=multi-user.target
EOF
}
[ ! -f "$FROM/worker/meaning.ts" ] || { unit ai "small models" worker/meaning.ts $'OOMScoreAdjust=500\nCPUWeight=50'; AI_UNIT=thezeroapp-ai; }
unit server "pages and API" server.ts "OOMScoreAdjust=-200"
unit worker "replies, alerts, refunds" worker/index.ts ""

job() { # name, user, command, when
  cat > "/etc/systemd/system/thezeroapp-$1.service" <<EOF
[Unit]
Description=TheZeroApp job: $1
OnFailure=thezeroapp-cry@$1.service

[Service]
Type=oneshot
User=$2
EnvironmentFile=$CONF/server.env
Environment=AWS_DEFAULT_REGION=$REGION
ExecStart=$3
EOF
  printf '[Unit]\nDescription=TheZeroApp job: %s\n\n[Timer]\nOnCalendar=%s\nPersistent=true\nAccuracySec=1s\n\n[Install]\nWantedBy=timers.target\n' "$1" "$4" > "/etc/systemd/system/thezeroapp-$1.timer"
}
install -m 755 "$FROM/ops/server/copies.sh" "$BASE/copies.sh"    # its own place, so it works even when a release is broken
chmod 644 "$CONF/server.env"; chmod 755 "$CONF"                  # no secrets in it. app.env stays closed
job watch watcher "/usr/bin/node $BASE/current/ops/numbers/watch.mjs" "*-*-* *:*:00"
job night root "$BASE/copies.sh night" "*-*-* 21:00:00"           # 2:30 at night in India
job files root "$BASE/copies.sh files" "*-*-* *:20:00"
job practise root "$BASE/copies.sh practise" "Sun *-*-01..07 21:45:00"
cat > /etc/systemd/system/thezeroapp-cry@.service <<EOF
[Unit]
Description=TheZeroApp: tell the founder that %i did not work

[Service]
Type=oneshot
EnvironmentFile=$CONF/server.env
ExecStart=/bin/sh -c '[ -n "\$(find /run/cry-%i -mmin -360 2>/dev/null)" ] || { touch /run/cry-%i; aws sns publish --region "\$REGION" --topic-arn "\$TOPIC" --subject "TheZeroApp: the job %i did not work" --message "Look on the server: journalctl -u thezeroapp-%i -n 50. Guide: docs/5-running/4-alarms.md"; }'
EOF
systemctl daemon-reload
systemctl enable -q caddy ${AI_UNIT:-} thezeroapp-server thezeroapp-worker
systemctl reload-or-restart caddy
systemctl enable -q --now thezeroapp-night.timer thezeroapp-files.timer thezeroapp-practise.timer
sha256sum < "$FROM/ops/server/setup.sh" > "$BASE/setup.done"
echo "The server is ready."
