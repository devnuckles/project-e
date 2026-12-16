#!/usr/bin/env bash
# Database backup. Usage: ./deploy/backup.sh [daily|pre-deploy]
# Cron (as the deploy user): 0 3 * * * /opt/queens-export/deploy/backup.sh daily >> /var/log/qe-backup.log 2>&1
set -euo pipefail
cd /opt/queens-export
set -a; source .env; set +a
LABEL="${1:-daily}"
DIR=/opt/queens-export/backups
mkdir -p "$DIR"
FILE="$DIR/${LABEL}-$(date +%F-%H%M).sql.gz"

docker compose -f deploy/docker-compose.prod.yml --env-file .env exec -T db \
  pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "$FILE"
test -s "$FILE"

find "$DIR" -name 'daily-*.sql.gz' -mtime +14 -delete
find "$DIR" -name 'pre-deploy-*.sql.gz' -mtime +14 -delete

# Offsite copy: set BACKUP_REMOTE in .env to an rclone remote path, for example b2:queens-export-backups
if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy "$FILE" "$BACKUP_REMOTE"
fi
echo "Backup written: $FILE"
