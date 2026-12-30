#!/usr/bin/env sh
# Cron example (reset every hour on the hour):
#   0 * * * * /path/to/ezbookkeeping/deploy/reset-demo-db.sh >> /var/log/ezbookkeeping-demo-reset.log 2>&1
set -eu

CONTAINER="${EBK_CONTAINER:-ezbookkeeping-demo-backend}"
DATA_DIR="${EBK_DATA_DIR:-$(cd "$(dirname "$0")" && pwd)/data}"
SEED_DB="${DATA_DIR}/ezbookkeeping.seed.db"
LIVE_DB="${DATA_DIR}/ezbookkeeping.db"

if [ ! -f "$SEED_DB" ]; then
  echo "[$(date '+%F %T')] ERROR: Seed database not found at $SEED_DB"
  exit 1
fi

echo "[$(date '+%F %T')] Resetting demo database from snapshot..."
docker stop "$CONTAINER" >/dev/null
cp -f "$SEED_DB" "$LIVE_DB"
chown 1000:1000 "$LIVE_DB" 2>/dev/null || true
rm -f "${LIVE_DB}-wal" "${LIVE_DB}-shm"
docker start "$CONTAINER" >/dev/null
echo "[$(date '+%F %T')] Demo database reset complete."
