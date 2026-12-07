# SQLite mode

This guide covers running LessonLab with SQLite and one isolated database per subdomain. PostgreSQL remains the default; nothing changes for existing deployments that do not set `DB_PROVIDER`.

## How it works

- `DB_PROVIDER=sqlite` selects the SQLite backend.
- The request host selects the database:
  - `localhost` or `www.localhost` → `main.db`
  - `app1.localhost` → `app1.db`
  - `app2.localhost` → `app2.db`
- A host outside `TENANT_BASE_DOMAIN` uses `main.db`.
- Nested hosts such as `deep.app1.localhost` are rejected with HTTP 400.
- The first request for a tenant creates its database file and applies every pending SQLite migration before serving data.
- Accounts, classes, lessons, results, access codes, share links, uploaded files, and worker jobs are isolated per host.

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `DB_PROVIDER` | `postgresql` | Set to `sqlite` to enable this mode. |
| `DATABASE_URL` | — | Required for PostgreSQL; ignored in SQLite mode. |
| `SQLITE_DATA_DIR` | `./data/sqlite` | Writable local directory for `<tenant>.db` files. |
| `TENANT_BASE_DOMAIN` | hostname of `APP_BASE_URL` | Suffix used to derive tenants, e.g. `localhost` or `example.com`. |
| `STORAGE_ROOT` | `./data` | Each tenant stores media under `tenants/<tenant>/`. |

Example:

```bash
DB_PROVIDER=sqlite
DATABASE_URL=
SQLITE_DATA_DIR=./data/sqlite
TENANT_BASE_DOMAIN=localhost
STORAGE_ROOT=./data
```

## Local quick start

1. Edit `.env`:
   ```bash
   DB_PROVIDER=sqlite
   # DATABASE_URL=...
   SQLITE_DATA_DIR=./data/sqlite
   TENANT_BASE_DOMAIN=localhost
   ```
2. Start Redis (required for sessions/throttling):
   ```bash
   docker run -d --name lessonlab-redis -p 6379:6379 redis:7-alpine
   ```
3. Start the app and worker:
   ```bash
   npm run dev
   npm run worker
   ```
4. Open:
   - `http://localhost:3000` → `main.db`
   - `http://app1.localhost:3000` → `app1.db`
   - `http://app2.localhost:3000` → `app2.db`

On most systems `*.localhost` resolves to `127.0.0.1` automatically. If it does not, add host entries:

```text
127.0.0.1 app1.localhost app2.localhost
```

## Docker Compose

Use the SQLite Compose file, which starts web, worker, and Redis without PostgreSQL:

```bash
docker compose -f docker-compose.sqlite.yml up -d --build
curl -fsS http://localhost:3100/api/health
```

Data lives in the `media` volume:

- `/data/sqlite/<tenant>.db`
- `/data/media/tenants/<tenant>/...`

The default `docker-compose.yml` still starts PostgreSQL and remains the recommended production topology.

## All-in-one container

```bash
docker build --target all-in-one -t lessonlab:all-in-one .

docker run -d --name lessonlab \
  -p 3000:3000 \
  -e AUTH_SECRET="$(openssl rand -base64 48)" \
  -e APP_BASE_URL='http://localhost:3000' \
  -e DB_PROVIDER=sqlite \
  -e SQLITE_DATA_DIR=/data/sqlite \
  -e TENANT_BASE_DOMAIN=localhost \
  -v lessonlab-data:/data \
  lessonlab:all-in-one
```

In this mode the container skips embedded PostgreSQL, prepares `main.db`, and creates other tenant databases as subdomains receive requests.

## Initialization and migrations

- Migrations are checked in under `prisma/sqlite/migrations`.
- Applied migrations are recorded per database in `_tenant_migrations`.
- Existing tenant databases can be prepared at startup:
  ```bash
  npm run db:migrate:sqlite
  ```
- Changing an already-applied migration file is rejected; add a new migration instead.
- New tenants are provisioned lazily on first request. A one-time provisioning lock (`<tenant>.db.provision.lock`) prevents concurrent requests from racing.

## Switching back to PostgreSQL

Set:

```bash
DB_PROVIDER=postgresql
DATABASE_URL=postgresql://...
```

Restart the app. PostgreSQL data is unchanged, and SQLite files remain on disk. There is no automatic conversion in either direction.

## Backups

Stop web and worker, then archive the SQLite directory and media:

```bash
DB_PROVIDER=sqlite COMPOSE_FILE=docker-compose.sqlite.yml ./scripts/backup.sh
```

Restore:

```bash
DB_PROVIDER=sqlite COMPOSE_FILE=docker-compose.sqlite.yml \
  ./scripts/restore.sh backups/sqlite-<stamp>.tar.gz backups/sqlite-<stamp>.tar.gz
```

Keep SQLite files on a local disk. WAL mode is not safe on network filesystems.

## Proxy and security notes

- Forward the original `Host` header. If a proxy rewrites it, every request falls back to `main`.
- Point the base domain and wildcard subdomains at the app.
- Automatic provisioning means anyone who can reach a wildcard host can create a database. Restrict wildcard DNS or pre-provision tenants if that matters.
- Sessions are cookies scoped to the request host, so an `app1` session is not sent to `app2`.

## Verification

```bash
npm test
npm run test:integration          # requires Docker
npx playwright test --config playwright.sqlite.config.ts   # requires Redis + Chrome
```

If the app reports `SQLITE_BUSY` under load, reduce concurrent writers or move to PostgreSQL; SQLite allows one writer per database at a time.
