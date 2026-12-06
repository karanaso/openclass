# Spec Delta

## Purpose

Lets operators choose PostgreSQL or SQLite for the application's persistent data without changing the product's behavior, and keeps both backends on the same data model and migration discipline.

## ADDED Requirements

### Requirement: Selectable database backend

The system SHALL select its database backend from the `DB_PROVIDER` environment variable, SHALL accept `postgresql` and `sqlite`, and SHALL use `postgresql` when the variable is unset.

#### Scenario: Default backend

- **WHEN** the application starts without `DB_PROVIDER`
- **THEN** it connects to PostgreSQL exactly as before this change

#### Scenario: SQLite selected

- **WHEN** `DB_PROVIDER=sqlite` is set
- **THEN** the application stores and reads all application data in SQLite files

#### Scenario: Unsupported backend

- **WHEN** `DB_PROVIDER` contains a value other than `postgresql` or `sqlite`
- **THEN** configuration validation fails with a diagnostic naming `DB_PROVIDER` and the process does not serve traffic

### Requirement: Backend-specific configuration validation

When SQLite is selected, the system SHALL require a writable SQLite data directory, SHALL allow `DATABASE_URL` to be omitted, and SHALL reject an unusable directory before serving requests. PostgreSQL mode SHALL continue to require `DATABASE_URL`.

#### Scenario: SQLite without a database URL

- **WHEN** `DB_PROVIDER=sqlite` is set and `DATABASE_URL` is absent
- **THEN** validation succeeds using the configured SQLite data directory

#### Scenario: PostgreSQL without a database URL

- **WHEN** `DB_PROVIDER=postgresql` or the variable is unset and `DATABASE_URL` is absent
- **THEN** validation fails with a diagnostic naming `DATABASE_URL`

#### Scenario: Unusable SQLite directory

- **WHEN** the configured SQLite data directory cannot be created or written
- **THEN** validation fails with a diagnostic naming the directory and no requests are served

### Requirement: Equivalent data model

Both backends SHALL expose the same models, fields, relations, unique constraints, indexes, and enum values, so application behavior does not depend on the selected backend.

#### Scenario: Model parity

- **WHEN** the SQLite schema is compared with the canonical PostgreSQL schema
- **THEN** every model, field, relation, constraint, index, and enum matches except for backend-specific syntax

#### Scenario: Same application semantics

- **WHEN** a user performs the same operation under either backend
- **THEN** the observable result, validation error, or not-found response is the same

### Requirement: Provider-specific migration histories

The system SHALL keep a separate migration history for each backend, SHALL apply only the migrations for the selected backend, and SHALL fail startup rather than serve requests against a partially migrated database.

#### Scenario: Fresh SQLite database

- **WHEN** SQLite is selected and a database file has no schema
- **THEN** the SQLite migration history is applied before the first query is served

#### Scenario: PostgreSQL migrations are not reused

- **WHEN** SQLite is selected
- **THEN** no PostgreSQL migration file is executed against the SQLite database

#### Scenario: Migration failure

- **WHEN** a migration fails for the selected backend
- **THEN** the application reports the failure, does not serve requests, and exits non-zero in a supervised deployment

### Requirement: Backend-aware health reporting

The health check SHALL verify connectivity to the selected backend and SHALL report degraded when the SQLite database file or its directory is unavailable.

#### Scenario: Healthy SQLite backend

- **WHEN** SQLite is selected and the database file is readable and writable
- **THEN** the health check reports the database component as healthy

#### Scenario: Unavailable SQLite file

- **WHEN** SQLite is selected and the database file or its directory cannot be opened
- **THEN** the health check reports degraded and the container does not report healthy

### Requirement: No implicit cross-backend data transfer

The system SHALL NOT read, copy, or convert PostgreSQL data when SQLite is selected, and SHALL NOT read SQLite data when PostgreSQL is selected.

#### Scenario: Operator changes provider

- **WHEN** an existing PostgreSQL deployment is restarted with `DB_PROVIDER=sqlite`
- **THEN** it starts with an empty SQLite dataset and leaves the PostgreSQL data untouched

#### Scenario: Operator switches back

- **WHEN** a SQLite deployment is restarted with `DB_PROVIDER=postgresql`
- **THEN** it reads the PostgreSQL database and leaves the SQLite files untouched
