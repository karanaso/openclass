# Tasks

## 1. Backend configuration and schema tooling

- [x] 1.1 Add `DB_PROVIDER`, `SQLITE_DATA_DIR`, and `TENANT_BASE_DOMAIN` to `src/lib/env.ts`; make `DATABASE_URL` required only for PostgreSQL and validate the SQLite directory in SQLite mode. Verify with new `tests/env.test.ts` cases for defaults, valid SQLite config, and missing PostgreSQL URL.
- [x] 1.2 Add `scripts/sync-prisma-schema.mjs` that derives `prisma/sqlite/schema.prisma` from `prisma/schema.prisma`, rewriting only the datasource provider and the `@prisma/client-sqlite` output, with a `--check` mode. Verify `node scripts/sync-prisma-schema.mjs --check` exits zero and fails after a deliberate model edit.
- [x] 1.3 Create `prisma/sqlite/migrations/0001_init/migration.sql` and `migration_lock.toml` with `provider = "sqlite"`, generated from the SQLite schema. Verify applying the migration to a fresh temporary database creates every model table and index.
- [x] 1.4 Generate both clients from `npm run db:generate`, wire it into `predev`, `prebuild`, the Docker builder, and `serverExternalPackages`/`outputFileTracingIncludes` in `next.config.ts`. Verify `npm run db:generate && npm run typecheck` succeeds and both client packages exist.
- [x] 1.5 Add a model-parity test that compares model names, fields, enums, unique constraints, and indexes between the canonical and SQLite schemas. Verify the test fails when the SQLite schema is stale.
- [x] 1.6 Document the new variables and provider choice in `.env.example`, keeping PostgreSQL as the documented default. Verify every new variable appears with its default and requirement.

## 2. Host-to-tenant resolution and provisioning

- [x] 2.1 Implement `src/server/tenancy.ts` with host normalization, base-domain matching, `www`/`main` handling, single-label enforcement, and identifier validation. Verify unit tests cover `app1.localhost`, `app2.localhost`, `localhost`, `www.localhost`, `deep.app1.localhost`, ports, trailing dots, IDNs, and traversal input.
- [x] 2.2 Implement tenant database path resolution and a guarded runtime migrator that applies checked-in SQLite migrations in order, records names and checksums in `_tenant_migrations`, and rejects changed checksums. Verify tests cover fresh provisioning, re-running, checksum mismatch, and a migration failure leaving no partial schema.
- [x] 2.3 Add cross-process provisioning locking with bounded retry so concurrent first requests for one tenant converge on one migrated database. Verify a concurrent-provisioning test creates a single valid file and succeeds on every request.
- [x] 2.4 Rewrite `src/server/db.ts` to export `getPrisma()`, `getPrismaForHost()`, `getPrismaForTenant()`, and a cache keyed by tenant; keep the existing PostgreSQL singleton behavior for provider `postgresql`. Verify tests cover both providers, per-tenant client reuse, and rejection of an invalid host.
- [x] 2.5 Apply WAL, `busy_timeout`, and bounded `SQLITE_BUSY` retry settings when a SQLite tenant client is created. Verify a test performs concurrent writes through two clients and observes no unhandled busy error.
- [ ] 2.6 Replace default-parameter uses of the old `prisma` export across services and repositories with `db ?? await getPrisma()`, and update direct callers such as session loading, health, and route handlers. Verify `npm run typecheck` and the existing unit/integration suites pass under PostgreSQL.
- [x] 2.7 Add the duck-typed Prisma error helper and replace the two `instanceof Prisma.PrismaClientKnownRequestError` checks. Verify duplicate-registration and idempotency tests still pass under both clients.
- [x] 2.8 Mark database-backed pages dynamic where a build-time render could call `getPrisma()` without a request, and add the 400 response for rejected tenant hosts. Verify `npm run build` succeeds without a request context and a rejected-host test returns 400 without creating files.

## 3. Tenant-scoped media, links, and security

- [x] 3.1 Make storage request-aware: keep the flat `${STORAGE_ROOT}` root for PostgreSQL and use `${STORAGE_ROOT}/tenants/<tenantId>` for SQLite, with `getStorage()` and `getStorageForTenant()`. Verify unit tests for path isolation, traversal rejection, and PostgreSQL path compatibility.
- [x] 3.2 Update upload, lesson deletion, cleanup, and media-serving code to use the tenant storage instance and `storage?: LocalStorage` defaults. Verify an integration test cannot read or delete a file through another tenant's key.
- [x] 3.3 Derive registration invite links from the active request origin in SQLite host mode and keep `APP_BASE_URL` as the fallback. Verify a unit test returns `app1.localhost` and another returns `app2.localhost`.
- [x] 3.4 Tighten `assertSameOrigin` so SQLite host mode accepts only the request origin. Verify a mutation with an origin belonging to another tenant is rejected and a matching origin is accepted.
- [x] 3.5 Document the reverse-proxy requirement to forward the original `Host` header, and warn that wildcard DNS plus automatic provisioning lets anyone create a tenant database. Verify `docs/deployment.md` contains both warnings next to the SQLite configuration.

## 4. Queue and worker tenant propagation

- [x] 4.1 Add `tenantId` to `PipelineJob`, include it in `jobIdFor`, and make `enqueueStage` and `removeJobsForLesson` tenant-aware. Verify queue unit tests show separate job ids for the same lesson under two tenants and scoped removal.
- [x] 4.2 Resolve the tenant database and storage once per worker job and pass them to extraction/generation processors; use the same client in the failure handler. Verify a worker integration test processes an `app1` job only against the `app1` database and media root.
- [x] 4.3 Treat jobs without `tenantId` as `main` so pre-existing queued work completes during an upgrade. Verify a legacy payload test processes successfully against `main`.
- [x] 4.4 Update the cleanup script and any other script that opens a database directly to require or iterate tenants. Verify the script lists and cleans the intended tenant without touching another.

## 5. Container, operations, and documentation

- [ ] 5.1 Branch `docker/all-in-one-entrypoint.sh` on `DB_PROVIDER`: skip embedded PostgreSQL and its URL in SQLite mode, create the SQLite directory, and start web and worker. Verify a container smoke test with `DB_PROVIDER=sqlite` and `AI_PROVIDER=mock` reports healthy without a PostgreSQL process.
- [x] 5.2 Add `docker-compose.sqlite.yml` for web, worker, and Redis without PostgreSQL, while leaving `docker-compose.yml` unchanged as the default. Verify `docker compose -f docker-compose.sqlite.yml config` is valid and the default Compose config still includes PostgreSQL.
- [x] 5.3 Make the health check report the selected backend and the resolved tenant, and make missing or unwritable SQLite state degrade health. Verify tests cover healthy SQLite, unwritable directory, and healthy PostgreSQL.
- [ ] 5.4 Add SQLite backup and restore support to `scripts/backup.sh` and `scripts/restore.sh`, archiving `SQLITE_DATA_DIR` and the media volume. Verify a round trip restores tenant databases and media into a temporary directory.
- [x] 5.5 Update `README.md` and `docs/deployment.md` with SQLite configuration, subdomain behavior, first-run provisioning, proxy requirements, backup/restore, and the no-automatic-conversion limitation. Verify every documented command runs as written.

## 6. Integration verification

- [ ] 6.1 Add an end-to-end test that starts the app with `DB_PROVIDER=sqlite`, creates an account and class under `app1.localhost`, and confirms `app2.localhost` and `localhost` cannot see the account, lesson, access code, share link, or media.
- [ ] 6.2 Run the full existing PostgreSQL test suite to confirm host names do not create separate databases and current deployments are unchanged.
- [ ] 6.3 Run `npm run typecheck`, `npm test`, `npm run test:integration`, and `npm run build` under both `DB_PROVIDER` values.

## Blocked verification

- `npm run test:integration` could not run in this environment: the Docker daemon is unavailable, so Testcontainers cannot start PostgreSQL or Redis. Re-run it where Docker is available.
- `npx playwright test --config playwright.sqlite.config.ts` could not complete because the local environment has no Redis server and the login path requires Redis for throttling. Re-run it with Redis available.
- The all-in-one SQLite container smoke test and the SQLite backup/restore round trip could not run without Docker. The entrypoint and scripts pass shell syntax checks, and both Compose files pass `docker compose config`.
