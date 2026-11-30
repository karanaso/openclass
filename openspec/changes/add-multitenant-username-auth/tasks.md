# Tasks

## 1. Data model and migration

- [x] 1.1 Add `User` (with `disabledAt`), required `Class.ownerId`, the `AppSetting` singleton, and `RegistrationInvite` to `prisma/schema.prisma`; verify `npx prisma format` and `npx prisma validate` succeed.
- [x] 1.2 Create the hand-edited migration that creates the new tables, seeds `AppSetting` with registration enabled and no super admin, inserts the `legacy_unclaimed_owner` placeholder only when classes exist, backfills `Class.ownerId`, then enforces `NOT NULL` plus the FK/indexes; verify `npx prisma migrate deploy` succeeds against a fresh test database and the SQL contains the settings seed, conditional insert, backfill, `SET NOT NULL`, and foreign keys.
- [x] 1.3 Add `src/server/repositories/ownership.ts` with `requireOwnedClass`, `requireOwnedLesson`, `requireOwnedAttempt`, and `requireOwnedShareLink`; verify integration tests show owned records resolve and another account's records throw the not-found error.
- [x] 1.4 Add shared test fixtures for creating users, owned classes/lessons, and user-bound session cookies; verify a fixture smoke test can create two isolated accounts and one super-admin fixture without touching `TEACHER_PASSWORD`.
- [x] 1.5 Document the legacy-data claim, settings seed, and rollback steps in `docs/deployment.md`; verify the documented migration command matches `package.json` and the rollback note names the old env variables kept for rollback.

## 2. Authentication and account sessions

- [x] 2.1 Add `src/server/auth/username.ts` for trimming, lowercase normalization, and `^[A-Za-z0-9_-]{3,32}$` validation; verify unit tests cover valid names, case folding, length limits, and rejected characters.
- [x] 2.2 Replace the env-password helpers with Argon2id `hashPassword`/`verifyPassword` functions using memory 65536, time 3, parallelism 4; verify unit tests accept a correct password, reject a wrong one, and never expose the stored hash.
- [x] 2.3 Bind sessions to accounts: add `sub`/username to the JWT, require `userId` in `createSessionToken`, reject missing or disabled accounts in `getTeacherSession`/`getTeacherSessionFromRequest`, and compute `isSuperAdmin` from the settings singleton; verify unit tests round-trip the token and reject tampered/expired/role-only tokens, and integration tests reject deleted and disabled accounts.
- [x] 2.4 Extend login throttling with a normalized-username counter alongside the client-address counter, clearing both on success; verify unit tests cover lockout by IP, lockout by username, independent usernames, and successful reset.
- [x] 2.5 Implement policy-gated registration in `POST /api/auth/login`: lock the settings row, allow an unknown username only when public registration is enabled or a valid unused invite is supplied, reject invalid/used/revoked invites, consume the invite on creation, and keep existing-account sign-in unaffected by the switch; verify integration tests cover each allowed and rejected path.
- [x] 2.6 Assign the first successfully registered account as the permanent super admin under the settings lock, while still running the legacy-data claim; verify integration tests show exactly one super admin across concurrent first registrations, later accounts are regular, and the first account still inherits legacy classes.
- [x] 2.7 Update the login form with username, password, confirmation, and invite-token fields plus registration/invite copy in both locales; verify component tests submit all fields, show validation and disabled-registration errors, and redirect after success.
- [x] 2.8 Return `{ id, username, isSuperAdmin }` from `GET /api/admin/session`, show the username in `AdminHeader`, and render a Users link only for the super admin; verify the route test returns the full identity and the header tests show or hide the link correctly.
- [x] 2.9 Remove `TEACHER_PASSWORD`/`TEACHER_PASSWORD_HASH` from `src/lib/env.ts`, logger redaction, `.env.example`, README, `docs/auth.md`, and deployment examples; verify `tests/env.test.ts` passes with only `AUTH_SECRET` configured and `grep -R "TEACHER_PASSWORD" src docs README.md .env.example` returns no references.

## 3. Account administration and registration controls

- [x] 3.1 Add a `requireSuperAdmin` guard plus account directory service and `GET /api/admin/users`; verify super-admin access lists username, creation date, disabled status, and super-admin marker, while regular accounts receive 403 and unauthenticated requests receive 401 without account data.
- [x] 3.2 Build the super-admin-only `/admin/users` page with the account table and status controls; verify a component or E2E test shows the directory for the first account, hides it from a regular account, and renders no class, lesson, or result fields.
- [x] 3.3 Add registration-settings service and `GET|PATCH /api/admin/registration`, then wire the switch into `/admin/users`; verify the default is enabled, the super admin can disable and re-enable it, the value persists, and regular accounts cannot change it.
- [x] 3.4 Add invite service and `GET|POST /api/admin/invites` plus `DELETE /api/admin/invites/[id]`, then wire create/copy/revoke and pending/used status into `/admin/users`; verify the URL is returned only at creation, only the super admin can manage invites, and revoking prevents later registration.
- [x] 3.5 Add account disable/re-enable service and `PATCH /api/admin/users/[userId]`; verify a disabled account cannot sign in, an already-issued session is rejected on its next request, re-enabling restores access, and self-disable is rejected.
- [x] 3.6 Add confirmed account deletion service and `DELETE /api/admin/users/[userId]`; verify another account's classes, lessons, jobs, attempts, and artifacts are removed, queue jobs are cancelled or discarded, storage cleanup is attempted, the old session is rejected, self-deletion is rejected, and cancelling leaves everything intact.
- [x] 3.7 Add `docs/account-administration.md` describing the super-admin workflow, invite handling, account status, deletion consequences, and recovery limits; verify the documented routes and controls match the implemented page and APIs.

## 4. Tenant-scoped administration

- [x] 4.1 Pass the authenticated session from `withAdmin` to route handlers and make class list/create/update/reorder/delete/detail/title/lesson-list services require `ownerId`; verify class integration tests cover create/list/reorder/delete isolation and cross-tenant 404 responses.
- [x] 4.2 Scope ingestion, lesson retry/cancel/delete, and access-code regeneration to the owning account, updating their API routes and admin class/lesson pages; verify integration tests reject another account's class or lesson with 404 and leave its records unchanged.
- [x] 4.3 Scope lesson detail/title plus cards, questions, rubric, and topics services and their admin routes/pages; verify integration tests update owned content and return 404 without mutation for another account's lesson.
- [x] 4.4 Scope lesson resources, resource suggestions, and usage summaries and their admin routes/pages; verify integration tests cover owned reads/writes, cross-tenant 404s, and per-account usage totals.
- [x] 4.5 Scope results, attempt deletion, CSV exports, and share-link create/list/revoke to the owning account while keeping public token resolution unchanged; verify integration tests cover owned results/exports, cross-tenant 404s, and unchanged public share-link resolution.
- [x] 4.6 Sweep every remaining admin server component and API route to pass the session's account id, and confirm no service call still relies on a global query; verify `npx tsc --noEmit` succeeds and `grep -R "listClasses()\|createClass(body)\|getLessonDetail(" src/app src/server` shows only owner-aware calls.

## 5. Cross-tenant verification and regression

- [x] 5.1 Add an isolation integration test matrix covering classes, lessons, cards, questions, resources, rubric, topics, results, attempts, exports, share links, retry/cancel/delete, and access-code regeneration with two accounts; verify every cross-tenant request returns 404 and no data changes, including requests made by the super admin.
- [x] 5.2 Add a super-admin boundary test that lists account metadata but cannot open another account's class, lesson, results, or share link, and cannot see that content before deleting the account; verify each content request returns 404 while the account directory still works.
- [x] 5.3 Add a student-access regression test where lessons from two accounts are opened through their share links and 9-digit codes; verify students reach the correct lesson without an account and cannot use a student token on admin APIs.
- [x] 5.4 Add an end-to-end test for unknown-username registration and two-account isolation in the admin UI; verify the first account inherits seeded legacy data and becomes super admin, the second sees an empty class list, and neither can open the other's class URL.
- [x] 5.5 Add an end-to-end test for registration controls: disable public registration, verify an unknown username is rejected, create and use a single-use invite, verify reuse fails, disable and re-enable a regular account, and delete an account with confirmation; verify every state change is reflected in the UI.
- [ ] 5.6 Run the full verification suite — `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:integration`, `npm run test:e2e`, and `npm run build` — and resolve every failure before considering the change complete.

## Workflow follow-up

- Archive the change after review and full verification pass.
- Run `openspec archive add-multitenant-username-auth` and verify the main specs for `teacher-auth`, `tenant-isolation`, and `account-administration` reflect the deltas.
