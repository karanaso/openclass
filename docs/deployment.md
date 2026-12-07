# Deployment

## Prerequisites

- Docker Engine 24+ with Compose v2
- 4 vCPU, 8 GB RAM, 100 GB SSD recommended for a single class load
- A domain name and TLS termination (Caddy, nginx, or a load balancer)

## Configuration

```bash
cp .env.example .env
```

Set at least:

```bash
AUTH_SECRET=$(openssl rand -base64 48)
OPENAI_API_KEY=sk-...
AI_PROVIDER=openai
APP_BASE_URL=https://lessons.example.com
```

`.env` is never copied into the image (see `.dockerignore`). It is injected by Compose at runtime.

## Start with PostgreSQL (default)

```bash
docker compose build
docker compose up -d
docker compose ps
curl -fsS http://localhost:3100/api/health
```

Services:

- `web` — Next.js on host port `3100` (container `3000`), runs `prisma migrate deploy` in the entrypoint.
- `worker` — BullMQ processor for PDF extraction and content generation.
- `postgres` — PostgreSQL 16 with the `pgdata` volume.
- `redis` — Redis 7 with the `redisdata` volume.
- `media` — shared volume mounted at `/data` in web and worker.

The worker starts only after the web health check passes, which guarantees migrations ran.

## Start with SQLite and host-based tenants

See `docs/sqlite.md` for a focused quick-start, troubleshooting, and the full variable list.

SQLite is an opt-in backend. It is supported for local development and small self-hosted deployments, and each request host gets its own database:

| Host | Tenant | Database |
| --- | --- | --- |
| `lessons.example.com` | `main` | `main.db` |
| `www.lessons.example.com` | `main` | `main.db` |
| `app1.lessons.example.com` | `app1` | `app1.db` |
| `app2.lessons.example.com` | `app2` | `app2.db` |

Set:

```bash
DB_PROVIDER=sqlite
SQLITE_DATA_DIR=./data/sqlite
TENANT_BASE_DOMAIN=lessons.example.com
APP_BASE_URL=https://lessons.example.com
STORAGE_ROOT=./data
```

`DATABASE_URL` is not required in SQLite mode. Do not set it to a PostgreSQL URL at the same time; the app ignores PostgreSQL data when SQLite is selected.

Run the Compose variant without PostgreSQL:

```bash
docker compose -f docker-compose.sqlite.yml up -d --build
curl -fsS http://localhost:3100/api/health
```

`docker-compose.sqlite.yml` keeps SQLite databases in the `media` volume under `/data/sqlite` and uploads under `/data/media`. The default `docker-compose.yml` still starts PostgreSQL.

The first request for a new subdomain creates its database and applies every pending SQLite migration before serving the request. The `main.db` database is also prepared at container start. Migrations are checked in under `prisma/sqlite/migrations`; each applied migration is recorded in the database.

### Isolation

Every host is a fully isolated tenant: accounts, classes, lessons, results, access codes, share links, uploaded files, and queued jobs all belong to that host's database and storage root. A session cookie or resource identifier from `app1` does not resolve under `app2`.

### Domain and proxy requirements

- Point the base domain and wildcard subdomains at the reverse proxy.
- Forward the original `Host` header (for example `proxy_set_header Host $host;` in nginx, or the default in Caddy). If the proxy rewrites the host to an internal name, every request falls back to `main`.
- Automatic provisioning means anyone who can make a request to a wildcard host can create a tenant database. Restrict wildcard DNS or pre-provision tenants if that is a concern.
- Nested labels such as `deep.app1.example.com` are rejected with HTTP 400 instead of creating a nested database.

### Switching backends

There is no automatic data conversion:

- Setting `DB_PROVIDER=sqlite` on a PostgreSQL deployment starts with an empty SQLite dataset.
- Setting `DB_PROVIDER=postgresql` again reads the existing PostgreSQL database and leaves SQLite files untouched.

Back up before switching.

## Reverse proxy

Terminate TLS in front of `web:3100` and forward:

```caddy
lessons.example.com {
  reverse_proxy 127.0.0.1:3100
}
```

For host-based SQLite tenants, either list the subdomains or use a wildcard site block, and preserve the incoming host. Set `APP_BASE_URL` to the main public URL; in SQLite mode generated links use the active request host. Cookies are `Secure` when `NODE_ENV=production`.

## Health

`GET /api/health` returns `200` with `{status:"ok", checks:{env,database,redis,storage}, backend, tenant}` or `503` with `status:"degraded"` and the failing checks. `backend` is `postgresql` or `sqlite`; `tenant` is the resolved tenant (`main` in PostgreSQL mode). The endpoint reports `400` for an unsupported tenant host. The Compose healthcheck uses it.

## Upgrades

```bash
git pull
docker compose build
docker compose up -d
```

Migrations are forward-only. Take a backup before upgrading. Roll back by restoring the previous database and media snapshot and checking out the prior image tag.

For SQLite, run `npm run db:migrate:sqlite` (or restart the all-in-one container) to prepare existing tenant databases. New tenants are migrated on first use.

### Multi-tenant account upgrade

The account migration creates `User`, `AppSetting`, and `RegistrationInvite`, seeds the settings singleton with public registration enabled, and preserves existing classes under the reserved `legacy_unclaimed_owner` account. The first successful registration after the upgrade inherits those classes and becomes the super admin. Later accounts start empty.

Keep `TEACHER_PASSWORD` and `TEACHER_PASSWORD_HASH` in the deployment environment until the new release is verified, because the prior image still requires them for rollback. Remove them after verification; the new image ignores them. If you roll back after accounts have been created, restore the pre-upgrade database snapshot—the prior image does not understand the new tables.

## Backup and restore

PostgreSQL keeps using `scripts/backup.sh` and `scripts/restore.sh`.

For SQLite:

```bash
DB_PROVIDER=sqlite COMPOSE_FILE=docker-compose.sqlite.yml ./scripts/backup.sh
DB_PROVIDER=sqlite COMPOSE_FILE=docker-compose.sqlite.yml \
  ./scripts/restore.sh backups/sqlite-<stamp>.tar.gz backups/sqlite-<stamp>.tar.gz
```

The SQLite backup stops web and worker, archives `/data/sqlite` and `/data/media` from the media volume, then starts them again. Keep SQLite files on a local disk; WAL mode is not safe on network filesystems.

## Resource notes

- Uploads are the main storage cost. Monitor `/data` and set `MAX_UPLOAD_BYTES`.
- OpenAI spend is driven by text generation. Use the usage summary and `GENERATION_MAX_ATTEMPTS` to control retries.
- SQLite allows one writer at a time per database. Use PostgreSQL for higher write concurrency.

## Single-container mode

`Dockerfile` also has an `all-in-one` target that runs the web server, worker, PostgreSQL 16, and Redis in one container. Use it for demos, evaluation, single-host hand-offs, and small deployments where operating Compose is not worth it. Compose remains the recommended production topology.

### Build and run

```bash
docker build --target all-in-one -t lessonlab:all-in-one .

docker run -d --name lessonlab \
  -p 3000:3000 \
  -e AUTH_SECRET="$(openssl rand -base64 48)" \
  -e OPENAI_API_KEY='sk-...' \
  -e APP_BASE_URL='http://localhost:3000' \
  -v lessonlab-data:/data \
  lessonlab:all-in-one

curl -fsS http://localhost:3000/api/health
docker logs -f lessonlab
```

For a keyless local run, add `-e AI_PROVIDER=mock`.

To use SQLite instead of embedded PostgreSQL, add:

```bash
-e DB_PROVIDER=sqlite \
-e SQLITE_DATA_DIR=/data/sqlite \
-e TENANT_BASE_DOMAIN=localhost
```

In SQLite mode the container skips PostgreSQL, starts Redis, prepares `main.db`, and creates `app1.db`, `app2.db`, and so on as those subdomains receive their first request. `http://app1.localhost:3000` reaches the `app1` tenant on most systems.

The container validates its environment before starting anything. A missing `AUTH_SECRET` or required OpenAI key exits non-zero with the failing variable in the log. The first PostgreSQL start initializes PostgreSQL under `/data/postgres`, starts Redis with append-only persistence, applies Prisma migrations, and only then starts the web server and worker. The `HEALTHCHECK` reports healthy when `/api/health` returns `ok`; expect up to 60 seconds on the first start.

### Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `AUTH_SECRET` | required | At least 32 characters; rotate to invalidate sessions. |
| `OPENAI_API_KEY` | required for `AI_PROVIDER=openai` | Not needed when `AI_PROVIDER=mock`. |
| `AI_PROVIDER` | `openai` | Set to `mock` to run without external AI calls. |
| `DB_PROVIDER` | `postgresql` | Set to `sqlite` to use per-host SQLite databases. |
| `DATABASE_URL` | loopback URL built from `POSTGRES_*` | Required only in PostgreSQL mode; set to use an external database. |
| `SQLITE_DATA_DIR` | `./data/sqlite` (`/data/sqlite` in the container) | Tenant database directory in SQLite mode. |
| `TENANT_BASE_DOMAIN` | hostname of `APP_BASE_URL` | Domain suffix used to derive tenant identifiers. |
| `APP_BASE_URL` | `http://localhost:3000` | Public origin used in links and cookies. |
| `POSTGRES_USER` | `lessonlab` | Embedded database role; used only when the cluster is first initialized. |
| `POSTGRES_PASSWORD` | `lessonlab` | Embedded database password; used only when the cluster is first initialized. |
| `POSTGRES_DB` | `lessonlab` | Embedded database name; used only when the cluster is first initialized. |
| `POSTGRES_PORT` | `5432` | Loopback port for the embedded database. |
| `REDIS_PORT` | `6379` | Loopback port for the embedded Redis. |

### SQLite limitations

- SQLite mode is intended for a single host and modest write concurrency.
- It does not support replication, clustering, or operation over a network filesystem.
- Existing PostgreSQL data is not converted automatically.
- The all-in-one image still contains PostgreSQL so the default mode is unchanged; SQLite mode simply does not start it.
