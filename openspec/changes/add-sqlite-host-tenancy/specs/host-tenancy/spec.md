# Spec Delta

## Purpose

Serves several fully isolated workspaces from one application instance by mapping each request host to its own SQLite database, media directory, and background jobs.

## ADDED Requirements

### Requirement: Host-derived tenant identity

When SQLite is selected, the system SHALL derive a tenant identifier from the request host using the configured tenant base domain, SHALL map a single leading subdomain label to that tenant, and SHALL use `main` when the host has no subdomain label.

#### Scenario: Subdomain maps to a tenant

- **WHEN** a request arrives for `app1.localhost` and the tenant base domain is `localhost`
- **THEN** the request uses the tenant identifier `app1`

#### Scenario: Second subdomain stays separate

- **WHEN** a request arrives for `app2.localhost` and the tenant base domain is `localhost`
- **THEN** the request uses the tenant identifier `app2` and not `app1`

#### Scenario: No subdomain uses the main tenant

- **WHEN** a request arrives for `localhost` or another host that has no subdomain label below the tenant base domain
- **THEN** the request uses the tenant identifier `main`

#### Scenario: www alias

- **WHEN** a request arrives for `www.localhost` or `www.example.com` with the matching tenant base domain
- **THEN** the request uses the tenant identifier `main`

#### Scenario: Nested labels are not a tenant

- **WHEN** a request arrives for `deep.app1.localhost`
- **THEN** the system rejects the host as an unsupported tenant host rather than creating a nested tenant

### Requirement: Tenant identifier validation

The system SHALL accept only lowercase letters, digits, and hyphens in a tenant identifier, SHALL reject identifiers that are empty or contain path separators or traversal sequences, and SHALL reject such requests without creating or opening a database outside the configured SQLite directory.

#### Scenario: Valid identifier

- **WHEN** the host maps to `class-7`
- **THEN** the system uses `class-7` as the tenant identifier

#### Scenario: Path traversal attempt

- **WHEN** the host maps to an identifier containing `..`, `/`, `\`, a null byte, or another disallowed character
- **THEN** the system rejects the request and does not create or open a database file

### Requirement: Default tenant database

The system SHALL store each SQLite tenant in a database file named after its tenant identifier inside the configured SQLite data directory, and the `main` tenant SHALL use `main.db`.

#### Scenario: Tenant file location

- **WHEN** the SQLite data directory is `./data/sqlite` and a request uses tenant `app1`
- **THEN** the database file is `./data/sqlite/app1.db`

#### Scenario: Main tenant file

- **WHEN** a request uses the `main` tenant
- **THEN** the database file is `./data/sqlite/main.db`

### Requirement: Automatic tenant provisioning

The system SHALL create and migrate a tenant database on first use, SHALL apply every pending SQLite migration before serving a query from that database, and SHALL make concurrent first requests for the same tenant converge on one provisioned database.

#### Scenario: First request for a new tenant

- **WHEN** no database file exists for tenant `app1`
- **THEN** the system creates it, applies the SQLite migrations, and serves the request

#### Scenario: Concurrent first requests

- **WHEN** two requests for the same new tenant arrive at the same time
- **THEN** both use the same fully migrated database file and neither observes a partial schema

#### Scenario: Provisioning failure

- **WHEN** creating or migrating a tenant database fails
- **THEN** the request fails with a server error and the system does not serve an unmigrated database

### Requirement: Cross-tenant data isolation

A request SHALL read and write only data in its own tenant database, and identifiers from another tenant SHALL behave as not found.

#### Scenario: Account from another tenant

- **WHEN** a session cookie created under `app1` is presented to `app2`
- **THEN** no matching account exists, the request is unauthenticated, and no `app1` data is disclosed

#### Scenario: Lesson identifier from another tenant

- **WHEN** a request under `app2` names a lesson identifier that exists only in `app1`
- **THEN** the system responds with not found

#### Scenario: Access code from another tenant

- **WHEN** a student submits a valid 9-digit access code under `app2` that belongs to a lesson in `app1`
- **THEN** the code does not resolve and no lesson from `app1` is disclosed

#### Scenario: Share link from another tenant

- **WHEN** a share link created under `app1` is opened under `app2`
- **THEN** the link does not resolve and no lesson from `app1` is disclosed

### Requirement: Tenant-scoped background processing

Every queued generation job SHALL carry the tenant identifier of the request that created it, and the worker SHALL process that job only against the same tenant database and media root.

#### Scenario: Upload under a tenant

- **WHEN** a lesson is uploaded through `app1`
- **THEN** its extraction and generation jobs run against `app1`'s database and media directory

#### Scenario: Job from another tenant

- **WHEN** the worker processes a job carrying tenant `app1`
- **THEN** it does not read or write any tenant other than `app1`

#### Scenario: Cancel or delete requests

- **WHEN** a user under `app2` cancels jobs or deletes a lesson
- **THEN** only `app2` jobs and media are affected

### Requirement: Tenant-scoped media storage

When SQLite host tenancy is active, the system SHALL store uploaded files and generated media under a per-tenant storage root, SHALL serve media only from the requesting tenant's root, and SHALL delete only the requesting tenant's files.

#### Scenario: Uploaded file location

- **WHEN** a file is uploaded under tenant `app1`
- **THEN** it is stored under the `app1` tenant storage root

#### Scenario: Cross-tenant media request

- **WHEN** a request under `app2` asks for a storage key that belongs to `app1`
- **THEN** the system responds with not found

#### Scenario: Deletion stays scoped

- **WHEN** a user under `app2` deletes a lesson
- **THEN** only files under the `app2` tenant root are removed

### Requirement: Host-derived application links

When SQLite host tenancy is active, generated share links, registration invite links, and same-origin checks SHALL use the active request host and scheme rather than a single configured base URL.

#### Scenario: Share link under a tenant

- **WHEN** a teacher under `app1.localhost` creates a share link
- **THEN** the returned link uses `app1.localhost` as its host

#### Scenario: Invite under a tenant

- **WHEN** a teacher under `app2.localhost` creates a registration invite
- **THEN** the returned invite link uses `app2.localhost` as its host

#### Scenario: Same-origin mutation

- **WHEN** a mutation under `app1.localhost` carries the origin `http://app1.localhost`
- **THEN** the same-origin check accepts it even if `APP_BASE_URL` names another host

### Requirement: PostgreSQL mode is unchanged

When PostgreSQL is selected, host names SHALL NOT create separate databases or storage roots, and the deployment SHALL continue to use its single configured `DATABASE_URL`.

#### Scenario: Multiple hosts on PostgreSQL

- **WHEN** PostgreSQL is selected and requests arrive for `app1.localhost` and `app2.localhost`
- **THEN** both requests use the same PostgreSQL database and the same storage root as before this change
