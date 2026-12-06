# Spec Delta

## ADDED Requirements

### Requirement: Optional SQLite runtime

The container SHALL honor `DB_PROVIDER=sqlite` by skipping the embedded PostgreSQL process, applying SQLite migrations to the tenant databases on the persistent volume, and keeping PostgreSQL as the default when the variable is unset.

#### Scenario: Start with SQLite

- **WHEN** the all-in-one container starts with `DB_PROVIDER=sqlite` and a valid `AUTH_SECRET`
- **THEN** PostgreSQL is not started, SQLite uses the persistent volume, and the web server and worker start successfully

#### Scenario: SQLite tenant databases persist

- **WHEN** a SQLite container is stopped and started again with the same volume
- **THEN** the tenant databases, uploaded files, and pending jobs are still present

#### Scenario: Default remains PostgreSQL

- **WHEN** the container starts without `DB_PROVIDER`
- **THEN** it initializes and uses embedded PostgreSQL exactly as before this change

#### Scenario: SQLite failure blocks startup

- **WHEN** the SQLite data directory is unwritable or a SQLite migration fails
- **THEN** the container reports a diagnostic, does not start the web server or worker, and exits non-zero

#### Scenario: Health reflects SQLite

- **WHEN** the app runs with SQLite inside the container
- **THEN** the health check reports health for the SQLite backend instead of requiring PostgreSQL

### Requirement: Compose SQLite option

The Compose deployment SHALL allow enabling SQLite without starting the PostgreSQL service, while the default Compose configuration SHALL continue to start PostgreSQL.

#### Scenario: SQLite Compose start

- **WHEN** the operator enables SQLite in the Compose environment
- **THEN** the web and worker services start without the PostgreSQL service and use SQLite files on the shared data volume

#### Scenario: Default Compose start

- **WHEN** the operator does not enable SQLite
- **THEN** Compose starts PostgreSQL, web, and worker as before
