#!/bin/sh
set -eu

if [ $# -lt 2 ]; then
  echo "Usage: scripts/restore.sh <db-dump-or-sqlite-archive> <media-archive>"
  echo "For SQLite, pass the archive twice or use: DB_PROVIDER=sqlite scripts/restore.sh <sqlite-archive> <sqlite-archive>"
  exit 1
fi

DB_DUMP=$1
MEDIA_ARCHIVE=$2
POSTGRES_USER=${POSTGRES_USER:-lessonlab}
POSTGRES_DB=${POSTGRES_DB:-lessonlab}
DB_PROVIDER=${DB_PROVIDER:-postgresql}
MEDIA_VOLUME=${MEDIA_VOLUME:-lessonlab_media}
COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.sqlite.yml}

if [ "$DB_PROVIDER" = "sqlite" ]; then
  echo "Stopping web and worker"
  docker compose -f "$COMPOSE_FILE" stop web worker >/dev/null 2>&1 || true
  echo "Restoring SQLite databases and media from $DB_DUMP"
  docker run --rm \
    -v "$MEDIA_VOLUME":/data \
    -v "$(cd "$(dirname "$DB_DUMP")" && pwd)":/backup:ro \
    alpine:3.20 \
    sh -c "rm -rf /data/sqlite /data/media && tar xzf /backup/$(basename "$DB_DUMP") -C /data"
  echo "Starting web and worker"
  docker compose -f "$COMPOSE_FILE" start web worker >/dev/null 2>&1 || true
  echo "Restore complete"
  exit 0
fi

echo "Stopping application services"
docker compose stop web worker

echo "Restoring PostgreSQL from $DB_DUMP"
docker compose exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < "$DB_DUMP"

echo "Restoring media from $MEDIA_ARCHIVE"
docker run --rm \
  -v lessonlab_media:/data \
  -v "$(cd "$(dirname "$MEDIA_ARCHIVE")" && pwd)":/backup:ro \
  alpine:3.20 \
  sh -c "rm -rf /data/* && tar xzf /backup/$(basename "$MEDIA_ARCHIVE") -C /data"

echo "Starting application services"
docker compose start web worker

echo "Restore complete"
