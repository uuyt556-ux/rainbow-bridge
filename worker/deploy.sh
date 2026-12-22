#!/usr/bin/env bash
# 별빛 무지개다리 실시간 서버(rainbow-bridge-chat) 배포
# Cloudflare Workers + Durable Object(SQLite) · 무료 플랜 0원
# 사용: CF_TEMPLE_DEPLOY_TOKEN 이 준비된 셸에서  bash worker/deploy.sh
set -euo pipefail

ACCOUNT_ID="${CF_ACCOUNT_ID:-4b7ad863db76a61d5dcb1ed2dfb602d0}"
SCRIPT="${SCRIPT:-rainbow-bridge-chat}"
DIR="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"

# 첫 배포에는 DO 클래스 마이그레이션을 함께 보내고, 이후에는 old_tag 만 맞춘다.
MIGRATION_TAG="${MIGRATION_TAG:-v1}"
if [ "${FIRST_DEPLOY:-0}" = "1" ]; then
  MIG='{"new_tag":"'"$MIGRATION_TAG"'","new_sqlite_classes":["Room"],"old_tag":null}'
else
  MIG='{"old_tag":"'"$MIGRATION_TAG"'","new_tag":"'"$MIGRATION_TAG"'"}'
fi

cat > "$TMP/meta.json" <<META
{"main_module":"index.js","compatibility_date":"2025-09-01","bindings":[{"type":"durable_object_namespace","name":"ROOMS","class_name":"Room"}],"migrations":$MIG}
META

curl -sS -o "$TMP/out.json" -w "deploy HTTP %{http_code}\n" \
  -X PUT "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/scripts/$SCRIPT" \
  -H "Authorization: Bearer $CF_TEMPLE_DEPLOY_TOKEN" \
  -F "metadata=@$TMP/meta.json;type=application/json" \
  -F "index.js=@$DIR/index.js;type=application/javascript+module"

head -c 900 "$TMP/out.json"
echo
grep -q '"success": *true' "$TMP/out.json" || exit 1
