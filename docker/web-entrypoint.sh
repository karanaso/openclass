#!/bin/sh
set -e
if [ "${DB_PROVIDER:-postgresql}" = "sqlite" ]; then
  echo "[web] SQLite mode: tenant migrations run on first use"
else
  npx prisma migrate deploy
fi
exec "$@"
