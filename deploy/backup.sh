#!/usr/bin/env bash
# Nightly database backup: a compressed dump kept on the server (last BACKUP_KEEP_LOCAL days)
# and, if BACKUP_BUCKET is set, copied to S3. Run by cron; safe to run by hand.
set -euo pipefail
cd "$(dirname "$0")"
set -a; source ./.env; set +a

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="backups/chowrun-$STAMP.sql.gz"
mkdir -p backups
docker compose exec -T db pg_dump -U chowrun --no-owner chowrun | gzip > "$FILE"
chmod 600 "$FILE"
echo "$(date -u) backup written: $FILE ($(du -h "$FILE" | cut -f1))"

if [[ -n "${BACKUP_BUCKET:-}" ]]; then
  docker run --rm -v "$PWD/backups:/backups:ro" \
    -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_REGION \
    amazon/aws-cli s3 cp "/$FILE" "s3://$BACKUP_BUCKET/$(basename "$FILE")" --only-show-errors
  echo "$(date -u) copied to s3://$BACKUP_BUCKET/"
fi

find backups -name 'chowrun-*.sql.gz' -mtime "+${BACKUP_KEEP_LOCAL:-7}" -delete
