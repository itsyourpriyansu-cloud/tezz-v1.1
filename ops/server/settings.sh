#!/bin/bash
# Brings the settings of the real site from AWS's locked store into one file that only root can read.
# You type them in the AWS page, under /thezeroapp/production/. They are never in Git and never on your PC.
set -euo pipefail
CONF="${ZERO_CONF:-/etc/thezeroapp}"
. "$CONF/server.env"
umask 077
aws ssm get-parameters-by-path --region "$REGION" --path /thezeroapp/production --with-decryption --output json | node "$(dirname "$0")/settings.mjs" "$DOMAIN" > "$CONF/app.env.new"
mv "$CONF/app.env.new" "$CONF/app.env"
