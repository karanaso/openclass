# tenant-isolation Specification

## Purpose
Isolate each registered account's classes, lessons, generated content, share links, and results from every other account, while keeping student access token-based and account-free.

## Requirements

### Requirement: Account-owned workspaces

The system SHALL assign every class to exactly one owning account, SHALL derive every lesson's ownership from its class, and SHALL create classes only within the workspace of the authenticated account.

#### Scenario: Class created in the signed-in workspace

- **WHEN** an authenticated account creates a class
- **THEN** the class is stored as owned by that account and appears only in that account's class list

#### Scenario: Lesson inherits class ownership

- **WHEN** an account uploads a lesson into one of its classes
- **THEN** the lesson belongs to the same account as its class and remains associated with that class

#### Scenario: Ownership cannot be chosen by the client

- **WHEN** a request includes an owner or account identifier that differs from the authenticated account
- **THEN** the system ignores the supplied identifier and uses the authenticated account

### Requirement: Tenant-scoped admin access

The system SHALL restrict every admin read, write, reorder, export, and deletion to records owned by the authenticated account, and SHALL respond that a record was not found when it belongs to another account.

#### Scenario: Class list is scoped

- **WHEN** an account opens the admin class list
- **THEN** it sees only classes it owns and none from other accounts

#### Scenario: Cross-tenant class read

- **WHEN** an account requests a class owned by another account
- **THEN** the system responds with not found and discloses no class or lesson data

#### Scenario: Cross-tenant mutation

- **WHEN** an account attempts to rename, reorder, delete, or export another account's class, lesson, results, share link, or resource
- **THEN** the system rejects the request as not found and leaves the other account's data unchanged

#### Scenario: Guessing a nested lesson identifier

- **WHEN** an account requests a lesson by identifier under one of its own classes while the lesson belongs to another account
- **THEN** the system responds with not found and returns no lesson content

### Requirement: Super-admin content boundary

The system SHALL limit the super admin's cross-account access to account metadata and account lifecycle actions, and SHALL NOT grant access to another account's classes, lessons, generated content, attempts, results, or share links.

#### Scenario: User directory exposes metadata only

- **WHEN** the super admin opens the account directory
- **THEN** the system shows usernames, creation dates, status, and the super-admin marker without class, lesson, or result data

#### Scenario: Super admin cannot open another workspace

- **WHEN** the super admin requests another account's class, lesson, results, or share link
- **THEN** the system responds with not found exactly as it would for any other non-owner

#### Scenario: Account deletion does not reveal content

- **WHEN** the super admin confirms deletion of another account
- **THEN** the account and its workspace are removed without exposing any of that workspace's content to the super admin

### Requirement: Tenant-safe student access

The system SHALL resolve student share links and 9-digit lesson access codes without requiring a student account, and SHALL expose only the lesson that the presented token or code identifies.

#### Scenario: Share link from one tenant

- **WHEN** a student opens a share link created by any account
- **THEN** the system opens the linked lesson in its normal student experience without asking the student to select or authenticate an account

#### Scenario: Access code from one tenant

- **WHEN** a student submits a valid 9-digit lesson access code
- **THEN** the system resolves the lesson regardless of which account owns it

#### Scenario: Token does not grant admin access

- **WHEN** a client presents only a student share token or access code to an admin endpoint
- **THEN** the system treats the request as unauthenticated and returns no admin data

### Requirement: Legacy data inheritance

The system SHALL assign every class and lesson that existed before accounts were introduced to the first account created after the upgrade, SHALL perform that assignment exactly once, and SHALL start every later account with an empty workspace.

#### Scenario: First account claims pre-existing data

- **WHEN** the first account is created after the upgrade and pre-existing classes exist without an owner
- **THEN** all pre-existing classes and their lessons become owned by that account and are visible in its admin area

#### Scenario: Later accounts receive nothing

- **WHEN** a second or later account is created after the upgrade
- **THEN** it starts with no classes or lessons and cannot see the inherited data

#### Scenario: Concurrent first registrations

- **WHEN** two unknown usernames are registered at the same time on an upgraded deployment
- **THEN** exactly one account inherits all pre-existing data and the other receives an empty workspace

#### Scenario: No pre-existing data

- **WHEN** the first account is created on a deployment with no pre-existing classes
- **THEN** registration succeeds and the account starts with an empty workspace

### Requirement: Tenant-scoped processing and artifacts

The system SHALL keep generation jobs, uploaded files, generated media, attempts, drafts, deck views, and results associated with their lesson's owning account, and SHALL never publish or serve them to another account.

#### Scenario: Background generation completes

- **WHEN** a lesson owned by one account finishes processing
- **THEN** its generated content and artifacts appear only in that account's lesson views

#### Scenario: Deletion cleanup stays scoped

- **WHEN** an account deletes a class or lesson
- **THEN** only artifacts belonging to that account's deleted records are removed or scheduled for cleanup
