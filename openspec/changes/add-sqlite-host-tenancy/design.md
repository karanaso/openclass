# Design

## Context

See `proposal.md` for motivation and `specs/` for required behavior.

Current constraints discovered in the code:

- A single generated `@prisma/client` is instantiated once in `src/server/db.ts`.
- Thirty-three modules import that client directly; most service functions already accept an optional `db: PrismaClient` parameter that defaults to the singleton, so request scoping can be threaded with a small mechanical change.
- `getStorage()` is also a process-wide singleton rooted at `STORAGE_ROOT`.
- The web and worker processes share a BullMQ queue whose job payload contains only `lessonId`, `stage`, `version`, `locale`, and `runId`.
- `prisma migrate deploy` runs in the Postgres entrypoints; SQLite needs a separate migration path and per-tenant files.
- Next.js server components, route handlers, and server actions can read the request `host` with `await headers()`; middleware runs in a separate execution context and cannot share an in-memory context with those handlers.

## Goals / Non-Goals

**Goals:**

- One build can run on either PostgreSQL or SQLite, selected by `DB_PROVIDER` at runtime.
- A single Next.js process serves host-scoped SQLite databases with request-scoped Prisma and storage access.
- The worker and web process always agree on a job's tenant.
- Existing PostgreSQL deployments require no data or configuration migration.

**Non-Goals:**

- Translating PostgreSQL data to SQLite or back.
- Per-host PostgreSQL databases or schemas.
- Sharing accounts or sessions across hosts.
- SQLite clustering, replication, or operation over network filesystems.
- Changing the product's domain-level behavior (classes, lessons, quizzes, results).

## Decisions

### 1. Two generated Prisma clients from one canonical model

Keep `prisma/schema.prisma` as the canonical PostgreSQL schema. Add `prisma/sqlite/schema.prisma` with `provider = "sqlite"` and generated output `@prisma/client-sqlite`; leave the PostgreSQL client at the default `@prisma/client`. A script (`scripts/sync-prisma-schema.mjs`) derives the SQLite schema from the canonical one by swapping only the datasource provider and generator output, and can run in check mode in CI. `npm run db:generate` generates both clients; `predev`, `prebuild`, and the Docker build call it.

Runtime selection in `src/server/db.ts`:

- `DB_PROVIDER=postgresql` instantiates the existing `@prisma/client` against `DATABASE_URL`.
- `DB_PROVIDER=sqlite` instantiates `@prisma/client-sqlite` with `datasourceUrl: "file:" + absolutePath` for each tenant and caches clients in a `Map<tenantId, Promise<PrismaClient>>`.

Application code keeps importing types from `@prisma/client`; the SQLite client is cast to that surface because both generated clients come from the same models. Runtime `Prisma.PrismaClientKnownRequestError` checks must become a duck-typed helper (`code === "P2002"`) because a separately generated client owns a different error class.

**Alternative rejected:** generate only the selected provider at build time. It would require a rebuild to change providers and make a single published image unable to serve SQLite. **Alternative rejected:** one client with a runtime-switched adapter. Prisma fixes the query dialect at generation time, so this is not supported.

### 2. Request-scoped access through an async `getPrisma()` accessor

Replace the exported `prisma` singleton with:

- `getPrisma(): Promise<PrismaClient>` — reads the request `host` via `await headers()`, resolves the tenant, and returns the cached client. Used by server components, route handlers, and server actions.
- `getPrismaForTenant(tenantId): Promise<PrismaClient>` — used by the worker, scripts, and code that already knows the tenant.
- `getPrismaForHost(host): Promise<PrismaClient>` — used by tests and non-Next entry points.

Service and repository signatures change from `db: PrismaClient = defaultPrisma` to `db?: PrismaClient`, followed by `const client = db ?? (await getPrisma())`. Existing call sites that pass an explicit client keep working. Functions with no `db` parameter that touch the database (session loading, health, a few route handlers) call `await getPrisma()` directly.

**Alternative rejected:** `AsyncLocalStorage` initialized in middleware. Next.js middleware does not share memory with route handlers or React Server Components, so the context would not follow the request. **Alternative rejected:** a synchronous proxy around the client. `headers()` is asynchronous in Next.js 15, so a synchronous property access cannot resolve the host.

Routes that use the database must be dynamic. The affected pages already depend on cookies or sessions; add `export const dynamic = "force-dynamic"` where a build-time render could otherwise call `getPrisma()` outside a request.

### 3. Host-to-tenant resolution

Add `src/server/tenancy.ts` with a pure resolver:

```ts
resolveTenantFromHost(host: string, options: {
  baseDomain: string;  // TENANT_BASE_DOMAIN, default hostname of APP_BASE_URL
  provider: "postgresql" | "sqlite";
}): string | null  // null = reject, otherwise "main" | "app1" | ...
```

Rules:

1. PostgreSQL mode always returns `main`; host tenancy is not applied.
2. Strip the port, lowercase the host, strip a trailing dot, and convert IDNs to ASCII.
3. If the host equals the base domain, return `main`.
4. If the host ends in `.${baseDomain}`, take the labels between the host and the base domain. Exactly one label is a tenant; more than one is rejected to avoid accidental nested databases.
5. `www` as that label resolves to `main`.
6. A valid label matches `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`. Empty, `..`, separators, null bytes, and invalid characters are rejected. Rejection returns HTTP 400 without touching the filesystem.
7. A host that does not end in the base domain returns `main` (the configured default database) rather than being rejected.

Database path is `${SQLITE_DATA_DIR}/${tenantId}.db`. `SQLITE_DATA_DIR` defaults to `./data/sqlite`; it is resolved to an absolute path and checked to remain inside the root before use.

**Alternative rejected:** explicit per-host mapping only. It does not satisfy the requested `app1.localhost` convention and adds operator work for every new workspace. The convention stays override-free; a future allowlist can be layered on without changing this resolver.

### 4. Lazy tenant provisioning with a checked-in SQLite migration

Author SQLite migrations with the Prisma CLI but do not require the CLI at runtime:

- `prisma/sqlite/migrations/0001_init/migration.sql` is generated once with `prisma migrate diff --from-empty --to-schema-datamodel prisma/sqlite/schema.prisma --script`.
- `prisma/sqlite/migrations/migration_lock.toml` declares `provider = "sqlite"`.
- At runtime, `provisionTenant(tenantId)` acquires `${dbPath}.provision.lock` with `fs.open(..., "wx")`, retries with bounded backoff if another process holds it, creates the directory, then applies pending files in lexicographic order inside one `$transaction`.
- Applied files are recorded in a `_tenant_migrations` table with name and checksum. A changed checksum for an applied migration fails provisioning instead of silently mutating a database.
- Prisma-generated SQLite SQL contains simple `CREATE TABLE` / `CREATE INDEX` statements, so the migrator splits on statement terminators. This is asserted by a test over the checked-in migration files.
- The first query waits for provisioning; failures surface as a 500 and are never served against a partial schema.
- Include `prisma/sqlite/migrations/**/*.sql` in Next.js output tracing so a standalone build can read them.

**Alternative rejected:** spawning `prisma migrate deploy` on first request. It depends on the CLI being present in every runtime image and is slow and fragile in a request path. **Alternative rejected:** pre-provisioning only. It would make a new subdomain fail until an operator runs a command.

### 5. SQLite connection and concurrency settings

Each tenant client sets:

- `PRAGMA journal_mode = WAL` once per database.
- `PRAGMA busy_timeout = 5000` and a bounded retry for `SQLITE_BUSY` on write paths.
- A small Prisma connection limit so web and worker do not open unbounded handles.

Web and worker may write concurrently; WAL allows one writer at a time. This is acceptable for the intended small deployments. Document local-disk-only storage and recommend PostgreSQL for higher write concurrency.

### 6. Tenant-aware queue jobs and worker

Add `tenantId: string` to `PipelineJob`. `jobIdFor` includes it so two tenants cannot collide. `enqueueStage` accepts the tenant explicitly; callers in request context pass the value obtained from the current request, and the worker passes `data.tenantId` when enqueueing the next stage. `removeJobsForLesson` filters on both `tenantId` and lesson.

The worker resolves `const db = await getPrismaForTenant(data.tenantId)` and `const storage = await getStorageForTenant(data.tenantId)` once per job, then passes them to processors. The failure handler uses the same tenant client. Jobs created before this change have no `tenantId`; the worker treats them as `main` for a safe upgrade.

### 7. Tenant-scoped media

`getStorage()` becomes tenant-aware: in PostgreSQL mode it returns the existing `${STORAGE_ROOT}` root; in SQLite mode it returns `${STORAGE_ROOT}/tenants/<tenantId>`. `getStorageForTenant(tenantId)` is the explicit worker/script variant. Service defaults become `storage?: LocalStorage` followed by `storage ?? (await getStorage())`.

Storage keys remain `lessons/<lessonId>/...`, but because lesson identifiers are generated per database and roots are separate, a key from one tenant cannot resolve under another. Media routes use the request tenant's storage. Cleanup and deletion continue to operate on the tenant root only. Existing PostgreSQL deployments keep their flat storage layout.

The backup and restore scripts gain a SQLite mode that archives `SQLITE_DATA_DIR` and the media volume, and restores both; PostgreSQL mode keeps `pg_dump`/`pg_restore`.

### 8. Host-derived origin for links and same-origin checks

When SQLite host tenancy is active:

- `registrationUrlForToken` builds the URL from the current request origin (forwarded from the caller) instead of `APP_BASE_URL`.
- Share-link UI already uses the browser origin; the server continues to return tokens, so no path change is needed.
- `assertSameOrigin` accepts only the request origin, not the global `APP_BASE_URL`, preventing a mutation on `app1` from being authorized by an `app2` base URL.
- `APP_BASE_URL` remains the fallback for non-request contexts and for PostgreSQL mode.

Proxy deployments must forward the original `Host` header. Document that requirement.

### 9. Environment and container behavior

Add to the env schema:

| Variable | Default | Rule |
| --- | --- | --- |
| `DB_PROVIDER` | `postgresql` | `postgresql` or `sqlite` |
| `DATABASE_URL` | — | required only for PostgreSQL |
| `SQLITE_DATA_DIR` | `./data/sqlite` | writable directory in SQLite mode |
| `TENANT_BASE_DOMAIN` | hostname of `APP_BASE_URL` | domain suffix used for tenant extraction |

`parseEnv` validates the SQLite directory by attempting `mkdir` and a write probe; tests use a temporary directory. The health check reports `checks.database` for the selected backend and adds `checks.tenant` with the resolved tenant under SQLite.

Container behavior:

- `docker/all-in-one-entrypoint.sh` branches on `DB_PROVIDER`. SQLite mode skips PostgreSQL startup and `DATABASE_URL` construction, provisions every `*.db` already in `SQLITE_DATA_DIR`, and starts web and worker.
- A separate `docker-compose.sqlite.yml` runs web, worker, and Redis without the PostgreSQL service; the existing `docker-compose.yml` remains the default.
- `docker/validate-env.ts` is unchanged because it consumes the updated schema.
- `.env.example` and `docs/deployment.md` document both modes and the lack of automatic data conversion.

## Risks / Trade-offs

- **SQLite writer contention between web and worker** → WAL, `busy_timeout`, bounded retries, one writer connection per process; recommend PostgreSQL for high concurrency.
- **WAL on network filesystems corrupts or stalls** → document local-disk-only storage and fail the health check when the directory is not writable.
- **Host header controls database selection** → validate the base domain and labels strictly, never interpolate the host into a path, and document that wildcard DNS plus automatic provisioning lets anyone create a tenant database; operators can pre-provision and restrict DNS.
- **Two generated clients drift** → schema-sync check in CI and a parity test over model names, fields, enums, and indexes.
- **Separate generated client error classes** → replace `instanceof Prisma.*` checks with code-based helpers.
- **Bundling two Prisma engines** → add both client packages to `serverExternalPackages` and verify the standalone/container build.
- **Lazy provisioning race** → cross-process lock file plus transactional migration application; concurrent requests converge on one schema.
- **First request for a tenant is slower** → one-time provisioning cost; document pre-provisioning for latency-sensitive deployments.
- **Existing scripts and docs assume PostgreSQL** → update backup, restore, health, deployment, and README before enabling SQLite in production.

## Migration Plan

1. Ship the opt-in `DB_PROVIDER=postgresql` path first; no existing deployment changes behavior.
2. For a new SQLite deployment, set `DB_PROVIDER=sqlite`, `SQLITE_DATA_DIR`, `TENANT_BASE_DOMAIN`, and `AUTH_SECRET`; start the app and open the root host to provision `main.db`.
3. Create each tenant by visiting its subdomain; the database and media root are created automatically.
4. Roll back by setting `DB_PROVIDER=postgresql` and restoring the previous `DATABASE_URL`; SQLite files remain untouched.
5. Back up SQLite by archiving `SQLITE_DATA_DIR` and the media volume while the app is stopped or after a WAL checkpoint.

## Open Questions

None.
