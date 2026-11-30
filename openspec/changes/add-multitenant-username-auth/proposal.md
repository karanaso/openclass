# Proposal

## Why

The app currently has a single teacher authenticated by one deployment-wide password, so every deployment serves exactly one school and all classes, lessons, and results belong to that single operator. To host multiple independent teachers on the same deployment, each account must become its own tenant, account creation must work without e-mail, SMS, or any external verification service, and the first operator must be able to decide who may join instead of leaving registration permanently open.

## What Changes

- **BREAKING**: Replace the environment-configured single teacher password with database-backed user accounts identified by a unique username and an Argon2 password hash.
- Add a combined login/registration form with username, password, and password confirmation. A known username with a valid password signs in; an unknown username is registered, activated immediately, and signed in without any e-mail, SMS, or other verification when registration is allowed.
- **BREAKING**: Remove the `TEACHER_PASSWORD` / `TEACHER_PASSWORD_HASH` configuration requirement; `AUTH_SECRET` remains required for session signing.
- Make the first account created after the upgrade the permanent super admin; that account also inherits all pre-existing classes and lessons.
- Add a super-admin-only user directory showing usernames, creation dates, account status, and the super-admin marker, without exposing another account's classes, lessons, or results.
- Add a global registration switch, enabled by default, that the super admin can turn off to stop unknown usernames from registering. Existing accounts can always sign in.
- Add single-use invite URLs that the super admin can create, copy, and revoke. A valid unused invite lets one person register even while public registration is disabled, and is consumed by that successful registration.
- Let the super admin disable and re-enable other accounts. Disabled accounts cannot sign in, and their existing sessions are rejected on the next request.
- Let the super admin permanently delete another account after confirmation; deletion removes that account's classes, lessons, generated content, attempts, jobs, and stored artifacts.
- Scope every class, lesson, generation job, share link, lesson resource, attempt, result, and student-access flow to the signed-in account, so one account can never read or mutate another account's content. Super-admin account metadata and account deletion are the only cross-account operations.
- Treat cross-tenant content identifiers as not found rather than forbidden, avoiding disclosure that another tenant's record exists.
- Keep student access unchanged from the student's perspective: share links and 9-digit lesson access codes continue to resolve without a student account, but only to lessons owned by a tenant.
- Add per-username login throttling in addition to the existing per-client-address throttling, so repeated failures against one username are limited without letting one client lock out every account.

## Capabilities

### New Capabilities

- `tenant-isolation`: Per-account ownership of classes and lessons, tenant-scoped admin access, cross-tenant not-found behavior, inheritance of pre-existing data by the first account, and a metadata-only boundary for super-admin account administration.
- `account-administration`: Super-admin designation, the account directory, the global registration switch, single-use invite links, account disable/re-enable, and confirmed account deletion.

### Modified Capabilities

- `teacher-auth`: Authentication changes from a single environment-configured password to username/password accounts with policy-gated automatic registration, invite-based registration, no external verification, account status checks, and account-aware sessions.

## Impact

- **Data model**: new `User`, `AppSetting`, and `RegistrationInvite` models; `User.disabledAt`; `Class.ownerId`; a seeded settings singleton for the registration switch and super-admin assignment; migration backfills existing classes before the ownership column becomes required.
- **Auth**: password/session/guard/rate-limit modules, `src/app/api/auth/login/route.ts`, `src/components/auth/login-form.tsx`, and invite-aware login state.
- **Administration**: new super-admin guard and services for users, registration settings, and invites; new `/admin/users` page and `/api/admin/users`, `/api/admin/registration`, and `/api/admin/invites` routes.
- **Services and repositories**: class-scoping across `classes.ts`, `ingestion.ts`, `lesson-control.ts`, `lesson-access-codes.ts`, `share-links.ts`, `student-access.ts`, `results.ts`, `cards.ts`, `questions.ts`, `resources.ts`, `resource-suggestions.ts`, `rubric.ts`, `topics.ts`, plus `src/server/repositories/*`.
- **API**: all existing `/api/admin/*` routes resolve the session's account and pass it into tenant-scoped services; the login route handles sign-in, policy-gated registration, and invite consumption.
- **Storage and queue**: account deletion removes queue jobs and `lessons/<lessonId>` storage prefixes for every lesson in the deleted workspace.
- **Pages**: login page gains username, confirmation, and invite context; admin header shows the signed-in username and a super-admin-only users link.
- **Configuration**: `TEACHER_PASSWORD` / `TEACHER_PASSWORD_HASH` removed from `.env.example`, `src/lib/env.ts`, logger redaction, deployment docs, and Docker configuration.
- **Tests**: existing auth, security, and integration tests that mint teacher sessions or set `TEACHER_PASSWORD` must create users and sign tokens with a user id; new tests cover auto-registration policy, invites, super-admin assignment and controls, account status, deletion cleanup, isolation, and legacy-data inheritance.
