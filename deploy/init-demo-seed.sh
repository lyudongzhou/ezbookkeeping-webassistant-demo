#!/usr/bin/env sh
set -eu

CONTAINER="${EBK_CONTAINER:-ezbookkeeping-demo-backend}"
DATA_DIR="${EBK_DATA_DIR:-$(cd "$(dirname "$0")" && pwd)/data}"
DEMO_USER="${DEMO_USER:-demo}"
DEMO_EMAIL="${DEMO_EMAIL:-demo@example.com}"
DEMO_PASS="${DEMO_PASS:-demo1234}"
API_BASE="${EBK_API_BASE:-http://127.0.0.1:8088/api}"

echo "1) Creating demo user '${DEMO_USER}' (if not exists)..."
docker exec "$CONTAINER" /ezbookkeeping/ezbookkeeping --no-boot-log userdata user-add \
  --username "$DEMO_USER" \
  --email "$DEMO_EMAIL" \
  --nickname "Demo User" \
  --password "$DEMO_PASS" \
  --default-currency CNY || true

echo "2) Temporarily clearing feature restrictions and generating 300s seeding token..."
docker exec "$CONTAINER" /ezbookkeeping/ezbookkeeping --no-boot-log userdata user-set-restrict-features \
  --username "$DEMO_USER" \
  --features "" || true

TOKEN=$(docker exec "$CONTAINER" /ezbookkeeping/ezbookkeeping --no-boot-log userdata user-session-new \
  --username "$DEMO_USER" --type api --expiresInSeconds 300 \
  | awk '/\[NewToken\]/{print $2}')

if [ -z "$TOKEN" ]; then
  echo "Failed to obtain temporary API token"
  exit 1
fi

echo "3) Seeding realistic 3-month demo accounts, tags, transactions, templates, and schedules..."
node "$(dirname "$0")/seed-demo-data.mjs" "$TOKEN" "$API_BASE"

echo "4) Revoking temporary CLI sessions and locking down dangerous settings for '${DEMO_USER}'..."
docker exec "$CONTAINER" /ezbookkeeping/ezbookkeeping --no-boot-log userdata user-session-clear --username "$DEMO_USER" || true
# Restrict: 1=UpdatePassword, 2=UpdateEmail, 3=UpdateProfile, 4=UpdateAvatar,
# 5=RevokeOtherSession, 6=Enable2FA, 7=Disable2FA, 8=ForgetPassword,
# 11=ClearAllData, 12=SyncSettings, 17=GenerateApiToken, 19=UploadCustomIcon
docker exec "$CONTAINER" /ezbookkeeping/ezbookkeeping --no-boot-log userdata user-set-restrict-features \
  --username "$DEMO_USER" \
  --features "1,2,3,4,5,6,7,8,11,12,17,19" || true

echo "5) Snapshotting clean SQLite database..."
docker stop "$CONTAINER" >/dev/null
cp -f "${DATA_DIR}/ezbookkeeping.db" "${DATA_DIR}/ezbookkeeping.seed.db"
chown 1000:1000 "${DATA_DIR}/ezbookkeeping.seed.db" 2>/dev/null || true
docker start "$CONTAINER" >/dev/null
echo "Done! Clean seed snapshot saved at: ${DATA_DIR}/ezbookkeeping.seed.db"
