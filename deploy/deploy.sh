#!/usr/bin/env bash
# Deploy a tagged release on the VPS. Usage: ./deploy/deploy.sh v1.0.0
# Also used for rollback: ./deploy/deploy.sh <previous tag>
set -euo pipefail
TAG="${1:?usage: deploy.sh <tag>}"
cd /opt/queens-export
COMPOSE="docker compose -f deploy/docker-compose.prod.yml --env-file .env"
PREV="$(cat .current_tag 2>/dev/null || true)"
export TAG

echo "Deploying $TAG (previous: ${PREV:-none})"
$COMPOSE pull web admin api

$COMPOSE up -d db redis
echo "Backing up the database before migrating"
./deploy/backup.sh pre-deploy

echo "Running migrations"
$COMPOSE run --rm api bun run migrate

$COMPOSE up -d web admin api caddy

healthy() {
  $COMPOSE exec -T api wget -qO- http://127.0.0.1:4000/health >/dev/null 2>&1 &&
  $COMPOSE exec -T web wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1 &&
  $COMPOSE exec -T admin wget -qO- http://127.0.0.1:3000/ >/dev/null 2>&1
}
ok=""
for _ in $(seq 1 30); do
  if healthy; then ok=1; break; fi
  sleep 2
done

if [ -z "$ok" ]; then
  echo "Health check failed for $TAG"
  if [ -n "$PREV" ] && [ "$PREV" != "$TAG" ]; then
    echo "Rolling the app back to $PREV (database migrations are not reverted; they must stay backward compatible)"
    TAG="$PREV" $COMPOSE up -d web admin api
  fi
  exit 1
fi

echo "$TAG" > .current_tag
docker image prune -f --filter "until=168h" >/dev/null
echo "Deployed $TAG"
