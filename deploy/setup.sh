#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 server (e.g. Amazon Lightsail).
# Usage (as root):  ./setup.sh chowrun.example.com
# Installs Docker from Ubuntu's own packages, creates /opt/chowrun with a .env
# (random database password, push keys), installs nightly backups, and starts Chow Run.
set -euo pipefail

DOMAIN="${1:-}"
if [[ -z "$DOMAIN" ]]; then
  echo "Usage: sudo ./setup.sh your-domain.example" >&2
  exit 1
fi
if [[ $EUID -ne 0 ]]; then
  echo "Run as root: sudo ./setup.sh $DOMAIN" >&2
  exit 1
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
DIR=/opt/chowrun

echo "==> Installing Docker and security updates"
apt-get update -y
apt-get install -y docker.io docker-compose-v2 unattended-upgrades cron gzip openssl
systemctl enable --now docker
dpkg-reconfigure -f noninteractive unattended-upgrades || true

echo "==> Copying deploy files to $DIR"
mkdir -p "$DIR/backups"
install -m 644 "$HERE/compose.yml" "$HERE/Caddyfile" "$DIR/"
install -m 755 "$HERE/update.sh" "$HERE/backup.sh" "$DIR/"

if [[ ! -f "$DIR/.env" ]]; then
  echo "==> Creating $DIR/.env"
  sed -e "s|^DOMAIN=.*|DOMAIN=$DOMAIN|" \
      -e "s|^APP_URL=.*|APP_URL=https://$DOMAIN|" \
      -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^EMAIL_FROM=.*|EMAIL_FROM=Chow Run <no-reply@$DOMAIN>|" \
      "$HERE/.env.example" > "$DIR/.env"
  chmod 600 "$DIR/.env"

  echo "==> Generating push alert keys"
  KEYS="$(docker run --rm ghcr.io/jnprogrammer/chow-run-worker:latest node scripts/vapid-keys.ts)"
  PUB="$(echo "$KEYS" | sed -n 's/^VAPID_PUBLIC_KEY=//p')"
  PRIV="$(echo "$KEYS" | sed -n 's/^VAPID_PRIVATE_KEY=//p')"
  sed -i -e "s|^VAPID_PUBLIC_KEY=.*|VAPID_PUBLIC_KEY=$PUB|" -e "s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=$PRIV|" \
         -e "s|^VAPID_SUBJECT=.*|VAPID_SUBJECT=https://$DOMAIN|" "$DIR/.env"
else
  echo "==> Keeping existing $DIR/.env"
fi

echo "==> Nightly backup at 03:17 server time"
echo "17 3 * * * root $DIR/backup.sh >> /var/log/chowrun-backup.log 2>&1" > /etc/cron.d/chowrun-backup
chmod 644 /etc/cron.d/chowrun-backup

echo "==> Starting Chow Run"
cd "$DIR" && ./update.sh

cat <<MSG

Done. Next:
  1. Fill in the email (SES) and backup settings:   sudo nano $DIR/.env
  2. Apply them:                                     cd $DIR && sudo ./update.sh
  3. Open https://$DOMAIN  (the certificate can take a minute the first time)
See docs/DEPLOY.md for the AWS steps.
MSG
