# Proposal

## Why

The app currently requires a single PostgreSQL database, which makes lightweight local runs and small self-hosted deployments heavier than necessary. Operators also have no way to serve several isolated workspaces from one process, so every school, demo, or customer needs a separate deployment. This change lets one `.env` choose SQLite and lets each subdomain use its own isolated database file.

## What Changes

- Add a `DB_PROVIDER` setting that selects `postgresql` (default) or `sqlite`; existing PostgreSQL deployments keep their current behavior without configuration changes.
- Make `DATABASE_URL` optional when SQLite is selected and add SQLite-specific configuration for the database directory and tenant base domain.
- Add Prisma schema and migration variants for SQLite, generated from the canonical schema so model definitions cannot drift.
- Resolve the target SQLite file from the request host: `app1.localhost` uses `app1.db`, `app2.localhost` uses `app2.db`, and a host without a subdomain uses `main.db`.
- Provision a tenant database on first use, applying the SQLite migrations before the request is served.
- Scope every request to its host's database so accounts, classes, lessons, results, and access codes are invisible across hosts.
- Carry the tenant identifier through queued generation jobs and scope uploaded media under a per-tenant storage root.
- Derive generated links and same-origin checks from the active request host instead of a single global `APP_BASE_URL`.
- Extend the container packaging so SQLite mode can run without the embedded PostgreSQL process while PostgreSQL remains the default.
- **BREAKING (configuration only)**: a deployment that sets `DB_PROVIDER=sqlite` must run the SQLite migration path; PostgreSQL data is not converted automatically.

## Capabilities

### New Capabilities

- `database-backends`: Selectable PostgreSQL/SQLite persistence, equivalent Prisma models, provider-specific migrations, environment validation, and migration tooling.
- `host-tenancy`: Host-to-database resolution, tenant provisioning, per-host isolation of data/media/worker jobs, and host-derived links.

### Modified Capabilities

- `container-packaging`: The all-in-one and Compose deployments must honor `DB_PROVIDER=sqlite` by skipping embedded PostgreSQL, while keeping the current PostgreSQL startup path as the default.

## Impact

- Configuration: `src/lib/env.ts`, `docker/validate-env.ts`, `.env.example`, `docker-compose.yml`, `docker/all-in-one-entrypoint.sh`, `Dockerfile`.
- Data layer: `prisma/schema.prisma`, new SQLite schema/migrations, `src/server/db.ts`, and the 33 modules that import the Prisma client or accept it as a default parameter.
- Tenancy: request-host resolution for server components and route handlers, new tenant-aware Prisma/storage accessors, and tenant identifiers in `src/server/queue.ts` and the worker processors.
- Media: `src/server/storage/index.ts`, media serving routes, upload and cleanup services.
- Links and security: `src/server/auth/guard.ts`, registration invite and share-link URL construction.
- Operations and docs: migration scripts, health checks, `README.md`, `docs/deployment.md`, and new tests for environment parsing, host resolution, tenant isolation, and provider parity.
- Out of scope: converting an existing PostgreSQL database to SQLite, running one PostgreSQL database per subdomain, sharing accounts across hosts, and SQLite replication or clustering.
