# Design

## Context

See `proposal.md` for motivation and the three delta specs for required behavior.

Current state that shapes the approach:

- Authentication is a single JWT with payload `{ role: "teacher" }`, signed with `AUTH_SECRET`, checked by `requireTeacher`. No teacher identity exists beyond "teacher".
- `Class` has no owner; every admin query is global. `Lesson` belongs to `Class`, and all lesson children (jobs, cards, questions, attempts, resources, share links) hang off `Lesson`.
- Admin APIs use `withAdmin`, which authenticates but does not pass identity to handlers. Admin pages call services directly after the layout checks the session.
- Registration is currently unconditional for any unknown username; there is no account directory, registration policy, or account status.
- Student access is already token-based (`ShareLink.tokenHash` and `Lesson.accessCode`) and must stay account-free.
- Integration tests create classes directly through Prisma and mint sessions with `createSessionToken()`, so both need account-aware fixtures after this change.

## Goals / Non-Goals

**Goals:**

- Make the account the tenant boundary with a single ownership source of truth.
- Replace the deployment password with database accounts without adding any verification dependency.
- Give the first account safe, explicit control over registration, invites, account status, and account deletion.
- Preserve token-based student access exactly as students experience it.
- Make cross-tenant mistakes hard: required `ownerId` parameters and centralized owned-record lookups instead of optional filters.
- Upgrade existing deployments without losing classes or lessons.

**Non-Goals:**

- Organizations, memberships, additional admin roles, or transferring records between accounts.
- Multiple super admins or a role-management UI; the first-account rule is the only designation.
- E-mail/SMS verification, password reset, username changes, or self-service account deletion.
- An audit log, billing, quotas, per-tenant branding, or student accounts.
- Hiding the fact that registration is open while the switch is on; no verification is a deliberate product constraint.

## Decisions

### 1. `User` owns `Class`; `Lesson` ownership is derived through its class

Add a `User` model:

- `id String @id @default(cuid())`
- `username String` — trimmed original casing, for display
- `usernameNormalized String @unique` — lowercased, used for lookup and uniqueness
- `passwordHash String` — Argon2id hash only
- `disabledAt DateTime?` — null when active
- `createdAt`, `updatedAt`

Add `Class.ownerId String` with a required relation to `User` (`onDelete: Cascade`) and index `[ownerId, position]`. Do **not** denormalize `ownerId` onto `Lesson`; every lesson query verifies `class.ownerId`.

Why: one ownership column cannot drift. The extra join is cheap at this scale, and `Lesson.classId` is already indexed. Cascading user deletion gives account deletion its workspace cascade.

Alternative rejected: `ownerId` on every table. It would require keeping denormalized values in sync across ingestion, publication, and deletion, and a mismatch becomes a silent leak.

### 2. Use a reserved legacy owner row for migration, then transfer atomically on first registration

The migration:

1. Creates `User`, `AppSetting`, and `RegistrationInvite`.
2. Seeds one `AppSetting` row (`id = "singleton"`) with `registrationEnabled = true` and no super admin.
3. If `Class` already has rows, inserts one placeholder user with `id = 'legacy_unclaimed_owner'` and `username = 'legacy:unclaimed'` (contains `:` so registration validation can never create it) plus an unusable password hash (`'!'`).
4. Adds `Class.ownerId` as nullable, sets every existing class to the placeholder, then makes the column `NOT NULL` and adds the FK/index.
5. If there were no classes, no placeholder is inserted and the column is simply required.

Registration handles the claim inside the same transaction as user creation:

1. Insert the new user.
2. `updateMany({ where: { ownerId: "legacy_unclaimed_owner" }, data: { ownerId: newUser.id } })`.
3. `deleteMany` the placeholder user (deleting zero rows when another concurrent registration already claimed it).

The conditional `UPDATE` takes row locks, so with concurrent first registrations exactly one transaction reassigns the classes; the other sees zero rows and gets an empty workspace. No classes can be created before registration because every admin route requires a session.

Why: keeps `Class.ownerId` non-null from the first post-migration request, avoids nullable-owner handling throughout the code, and makes "exactly once" a database property.

Alternative rejected: leaving `ownerId` nullable and claiming lazily. Every query would need to handle unowned rows, and a missed branch could expose legacy data.

### 3. `AppSetting` is the single source for registration policy and super-admin designation

`AppSetting` is a singleton row:

- `id String @id @default("singleton")`
- `registrationEnabled Boolean @default(true)`
- `superAdminId String? @unique` with a relation to `User` (`onDelete: Restrict`)

The first successful registration locks this row with `SELECT ... FOR UPDATE`, assigns `superAdminId` when it is null, and creates the account in the same transaction. Concurrent first registrations serialize on the row, so exactly one becomes super admin. The same lock is taken by the registration-switch update so a toggle cannot race a registration decision. `getAppSettings()` upserts the singleton if a deployment somehow lacks it, defaulting to registration enabled and no super admin.

Why one row instead of `User.isSuperAdmin`: a partial unique index on users is harder to express in Prisma, and a singleton pointer makes "exactly one super admin" and "who may toggle registration" one fact. The first account is permanent because no endpoint can change `superAdminId`.

Alternative rejected: marking the lowest-created user as super admin on every request. It is implicit, makes deletion and future role changes fragile, and cannot express "only one."

### 4. Sessions carry the account id and reject missing or disabled accounts

`TeacherSession` becomes `{ role: "teacher"; userId: string; username: string; isSuperAdmin: boolean }`.

- JWT payload: `sub = userId`, `username`, `role = "teacher"`, same issuer/audience and 7-day TTL.
- `createSessionToken({ userId, username }, ttl?)` requires the account; tests must create a user first.
- `verifySessionToken` requires a string `sub` and `role === "teacher"`.
- `getTeacherSession`/`getTeacherSessionFromRequest` verify the JWT, load the user, reject a missing or `disabledAt` account, read the singleton settings row, and compute `isSuperAdmin = settings.superAdminId === user.id`.
- Wrap the cookie-based reader in React `cache()` so the admin layout, header, and page in one request share the lookups.

Cookie name stays `teacher_session`; existing role-only tokens fail verification and force one re-login after deploy.

Why: the account id must be authoritative for scoping, and the DB check implements the account-bound and disabled-account requirements. A JWT-only check would keep deleted or disabled accounts alive until expiry.

### 5. One auth endpoint handles sign-in, policy-gated registration, and invite consumption

`POST /api/auth/login` accepts `{ username, password, confirmPassword, inviteToken? }`:

1. Validate with Zod: username `3..32` matching `^[A-Za-z0-9_-]+$`; password `8..128`; confirmation must equal password. Reject with `422 validation_error` before any lookup.
2. Normalize username with `trim().toLowerCase()`.
3. Check both throttling scopes (client address and normalized username) before touching the database.
4. Look up by `usernameNormalized`.
   - Found: reject if disabled, then verify Argon2id hash. Wrong password → record failures, `401 invalid_credentials`. A valid unused invite is ignored and not consumed.
   - Not found: begin a transaction, lock the `AppSetting` singleton, and decide whether registration is allowed. A supplied invite must be valid, unused, and unrevoked; an invalid supplied invite is rejected even when the switch is on. Without an invite, the switch must be enabled. Rejection creates no account.
5. Hash the password with the existing Argon2id parameters (`memoryCost 65536`, `timeCost 3`, `parallelism 4`), create the user with `username` (trimmed) and `usernameNormalized`, assign `superAdminId` if still null, run the legacy claim, and consume the invite with a conditional `updateMany({ where: { id, usedAt: null, revokedAt: null } })`.
6. On unique-username race (`P2002`), re-read the account and verify the submitted password like a normal sign-in; a competing registration with a different password is rejected.
7. Clear both failure counters and set the session cookie. Sign-in and registration return `200 { ok: true, user: { username, isSuperAdmin } }`.

Passwords live only in `passwordHash`. `isAuthConfigured`/`verifyTeacherPassword` are removed; `AUTH_SECRET` remains the only auth configuration.

Why one endpoint: the requested product behavior is "sign in, or register if the username is new and policy allows it". The invite token is part of the same form post, so a separate endpoint would duplicate validation and transaction logic.

### 6. Registration invites are single-use, hashed, revocable, and never expire

Add `RegistrationInvite`:

- `id String @id @default(cuid())`
- `tokenHash String @unique`
- `createdById String` → `User` (`onDelete: Cascade`)
- `usedById String?` → `User` (`onDelete: SetNull`)
- `usedAt DateTime?`, `revokedAt DateTime?`, `createdAt`

Generate 32 random bytes as a base64url token, return it only in the creation response, and store only its SHA-256 hash (same pattern as share links). The invite URL is `${APP_BASE_URL}/${locale}/login?invite=<token>`. The login form carries the token in a hidden field and shows invited-registration copy.

Consuming uses one conditional update, so two simultaneous registrations with the same invite cannot both succeed. Revocation sets `revokedAt`; the original URL is never recoverable, so "resend" means creating a new invite. No automatic expiry: the super admin controls the lifetime by revoking unused invites.

Why no expiry: the requested flow is "send someone a URL"; an arbitrary expiry can silently break a slow invitation. Single-use plus revoke bounds the exposure, and a future change can add expiry without changing the capability boundary.

### 7. Rate-limit both the client address and the username

Keep the existing Redis-backed counter for `login:fail:<ip>` and add `login:fail:user:<normalizedUsername>`. `assertLoginAllowed(ip, username)` rejects with 429 and a retry-after when either scope is at `LOGIN_MAX_FAILURES` within `LOGIN_WINDOW_SECONDS`. Failures increment both counters; a successful sign-in clears both. Validation failures that never reach a username lookup still increment the IP counter; confirmation mismatches also increment the username counter.

Why: per-IP alone lets a distributed attack guess one account; per-username alone lets one client lock out many accounts. Independent counters preserve both protections and the "one locked username does not lock others" scenario.

Trade-off: a distributed attacker can still lock a known username for the window. Mitigation is the bounded window and per-IP counter; a stricter proof-of-work or CAPTCHA would add an external dependency the request explicitly avoids.

### 8. Propagate the owner explicitly from request to data access

- `withAdmin` passes `{ session }` to its handler. Every admin route calls `withAdmin(request, async ({ session }) => ...)` and passes `session.userId` into services.
- Admin pages call `requireTeacher()` (or the cached session reader) and pass the account id to their service calls.
- Service functions take `ownerId` as a required first argument, before input/db/storage options. Required parameters let TypeScript find every missed call site.
- `src/server/repositories/ownership.ts` provides the only sanctioned lookups:
  - `requireOwnedClass(db, ownerId, classId)`
  - `requireOwnedLesson(db, ownerId, lessonId)` using `where: { id, class: { ownerId } }`
  - `requireOwnedAttempt(db, ownerId, attemptId)` via `attempt.lesson.class.ownerId`
  - `requireOwnedShareLink(db, ownerId, id)` via its class or lesson owner
- List/create/reorder queries always include the owner: `listClasses(ownerId)`, position computed with `where: { ownerId }`, reorder validates the full owned set.
- Nested resources (cards, questions, resources, rubric, topics, results, usage, lesson control, ingestion, access-code regeneration, share links) verify ownership through the lesson or class before reading or mutating.
- Cross-tenant content throws the existing `NotFoundError`, producing 404 with no data. This applies identically to reads and mutations, including requests made by the super admin.
- The only cross-account operations are the super-admin user directory, registration controls, account status changes, and account deletion. Those use account metadata, never tenant content.

Why explicit propagation: a single missed filter is a tenant data leak. Centralizing owned-record lookups reduces the surface to a few reviewed functions, while required parameters catch omissions at compile time.

Alternative rejected: `AsyncLocalStorage` request context inside services. It hides dependencies, is absent in the worker and in direct service tests, and makes accidental unscoped calls easier.

Alternative rejected: a global Prisma client extension that injects `ownerId`. It cannot reliably infer ownership for nested includes, raw queries, and worker access, and would be harder to verify than explicit checks.

### 9. Super-admin administration has its own guard, services, APIs, and page

- `requireSuperAdmin` calls `requireTeacher` and then rejects with `ForbiddenError` unless `session.isSuperAdmin`.
- New services: `account-administration.ts` (list accounts, set disabled status), `registration-settings.ts` (read/update switch), `registration-invites.ts` (create/list/revoke/consume).
- New APIs:
  - `GET /api/admin/users` — directory.
  - `PATCH /api/admin/users/[userId]` — disable/re-enable.
  - `DELETE /api/admin/users/[userId]` — confirmed deletion.
  - `GET|PATCH /api/admin/registration` — registration switch.
  - `GET|POST /api/admin/invites`, `DELETE /api/admin/invites/[id]` — invite lifecycle.
- New page `/admin/users` shows the switch, invite creation with copy, pending/used invite status, and the account table with status actions and a typed-confirmation delete dialog. The admin header shows a Users link only for the super admin.
- The directory returns usernames and account metadata only. It never joins classes, lessons, or results.
- Self-disable and self-delete are rejected before any write. Disabling another account sets `disabledAt`; re-enabling clears it. Deletion:
  1. Verify the target exists and is not the super admin.
  2. Collect the target's lesson ids and remove their queue jobs.
  3. Delete the user; `Class.ownerId` cascades through lessons, jobs, cards, questions, attempts, drafts, deck views, resources, and share links.
  4. Best-effort delete each `lessons/<lessonId>` storage prefix.
- A deleted or disabled account's existing JWT fails the DB check on its next admin request.

Why a dedicated page: registration policy, invites, account status, and deletion are one administrative workflow. Hiding it behind the existing class list would mix tenant content with cross-account controls.

### 10. Student access stays public and token-based

`resolveShareToken`, `resolveStudentAccess`, lesson-code lookup, and student session routes keep their current global token/code lookup. Ownership does not enter the student request path; a token or code identifies exactly one lesson, and the student experience only reads through that lesson id. Admin operations on those same share links still require ownership.

Why: adding tenant selection or accounts for students would break the existing share-link and 9-digit-code UX, which the proposal keeps out of scope.

### 11. Admin identity is visible, and environment credentials are removed

- `GET /api/admin/session` returns `{ ok, role, user: { id, username, isSuperAdmin } }`.
- `AdminHeader` shows the current username and a super-admin-only Users link.
- Remove `TEACHER_PASSWORD`/`TEACHER_PASSWORD_HASH` from `src/lib/env.ts`, `.env.example`, logger redaction, README, `docs/auth.md`, `docs/deployment.md`, and Docker examples. Update login and account-administration copy in `messages/el.json` and `messages/en.json`.

### 12. Worker and storage remain lesson-scoped

Queue jobs carry only `lessonId` and work on that lesson's rows and `lessons/<lessonId>` storage prefix. No worker change is needed for isolation; publication already writes only by `lessonId`. Account deletion removes the account's jobs before cascading its rows, and a worker that races a deleted lesson treats the missing row as a no-op.

## Risks / Trade-offs

- **Registration is open by default** → Anyone who can reach the app can create a tenant until the super admin turns the switch off. Mitigate by showing the switch prominently on `/admin/users` and keeping the dual-scope login throttling; this default matches the request.
- **Single super admin** → Losing the first account's password or credentials leaves no in-app administrator. Mitigate with self-protection (it cannot be disabled or deleted) and operator-assisted database recovery; multiple admins are a future change.
- **Super admin can delete whole workspaces** → Irreversible data loss. Mitigate with a typed username confirmation, a summary of what will be removed, and blocked self-deletion.
- **Invite URL leakage** → Anyone with a pending invite can register once. Mitigate by storing only hashes, showing the URL only at creation, supporting revoke, and avoiding query-token logging/redaction gaps. No expiry is a deliberate trade-off.
- **Forgotten owner filter** → A missed service argument could leak data. Mitigate with required `ownerId` parameters, centralized `requireOwned*` helpers, review of every admin route, and isolation integration tests per resource type.
- **Placeholder account exposure** → If the legacy row could authenticate, it would expose inherited data. Mitigate by using a username containing `:` that validation rejects, an unusable hash, and excluding the placeholder from login lookup by construction. The row is deleted during the claim transaction.
- **Username lockout DoS** → A distributed attacker can lock a username for the window. Accept the bounded window and per-IP counter; document that no CAPTCHA/external verification is used.
- **Deletion of a large workspace** → Cascading rows and storage cleanup can take time. Mitigate by deleting in one transaction, removing queue jobs first, and treating storage cleanup as best-effort after the database delete.
- **Migration lock** → Adding a required FK rewrites `Class` in one transaction. The table is small for this product; run in a maintenance window if a deployment is unusually large.
- **Extra DB lookup per admin request** → Resolving the account and settings on every request adds two small queries. Cache the cookie-based lookup per request with React `cache()`.
- **No password recovery** → A teacher who forgets their password cannot self-serve, and a super admin cannot reset another password. This is out of scope because no e-mail/SMS is allowed.
- **Rollback complexity** → The old app ignores the new tables/columns, but it needs `TEACHER_PASSWORD` to start. Keep the old variables in the deployment environment until the new release is verified, then remove them.

## Migration Plan

1. Add the Prisma models and hand-edit the generated migration to create `User`, `AppSetting`, and `RegistrationInvite`, seed the settings singleton with registration enabled, insert the legacy placeholder only when `Class` has rows, backfill `ownerId`, then enforce `NOT NULL` and the FK/index.
2. Deploy the migration (`prisma migrate deploy`).
3. Deploy the app. Existing sessions become invalid and users sign in again. The first account created claims all legacy classes/lessons and becomes the super admin.
4. Verify: first account sees legacy classes and `/admin/users`; second account sees an empty workspace and no users link; registration is enabled; disabling the switch blocks public registration; a single-use invite bypasses it; disabling a regular account blocks its next request.
5. Remove `TEACHER_PASSWORD`/`TEACHER_PASSWORD_HASH` from deployment secrets after verification. Keep them through step 4 for rollback.
6. Rollback: redeploy the previous app version while the old env vars are still present, then revert the migration (drop `RegistrationInvite`, `AppSetting`, and `User` fields/tables) only if account data is expendable.

## Open Questions

None. Remaining implementation details (exact service signatures and test fixtures) are mechanical and do not change the specs, approach, or task breakdown.
