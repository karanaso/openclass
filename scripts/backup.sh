#!/bin/sh
set -eu

STAMP=${1:-$(date +%Y%m%d-%H%M%S)}
BACKUP_DIR=${BACKUP_DIR:-./backups}
POSTGRES_USER=${POSTGRES_USER:-lessonlab}
POSTGRES_DB=${POSTGRES_DB:-lessonlab}
DB_PROVIDER=${DB_PROVIDER:-postgresql}
MEDIA_VOLUME=${MEDIA_VOLUME:-lessonlab_media}
COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.sqlite.yml}

mkdir -p "$BACKUP_DIR"

if [ "$DB_PROVIDER" = "sqlite" ]; then
  echo "Stopping web and worker for a consistent SQLite backup"
  docker compose -f "$COMPOSE_FILE" stop web worker >/dev/null 2>&1 || true
  echo "Backing up SQLite databases and media to $BACKUP_DIR/sqlite-$STAMP.tar.gz"
  docker run --rm \
    -v "$MEDIA_VOLUME":/data:ro \
    -v "$(cd "$BACKUP_DIR" && pwd)":/backup \
    alpine:3.20 \
    tar czf "/backup/sqlite-$STAMP.tar.gz" -C /data sqlite media
  docker compose -f "$COMPOSE_FILE" start web worker >/dev/null 2>&1 || true
  echo "Backup complete: $BACKUP_DIR/sqlite-$STAMP.tar.gz"
  exit 0
fi

echo "Backing up PostgreSQL to $BACKUP_DIR/db-$STAMP.dump"
docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$BACKUP_DIR/db-$STAMP.dump"

echo "Backing up media volume to $BACKUP_DIR/media-$STAMP.tar.gz"
docker run --rm \
  -v lessonlab_media:/data:ro \
  -v "$(cd "$BACKUP_DIR" && pwd)":/backup \
  alpine:3.20 \
  tar czf "/backup/media-$STAMP.tar.gz" -C /data .

echo "Backup complete: $BACKUP_DIR/db-$STAMP.dump and $BACKUP_DIR/media-$STAMP.tar.gz"
