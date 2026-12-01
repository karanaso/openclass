# Tasks

## 1. Data model and encryption

- [x] 1.1 Add nullable `RegistrationInvite.tokenEncrypted` to `prisma/schema.prisma` and create the migration; verify `npx prisma migrate deploy` succeeds on a fresh test database and an existing invite row is left with `tokenEncrypted = NULL`.
- [x] 1.2 Add `src/server/auth/secret-box.ts` implementing versioned AES-256-GCM encryption with an HKDF-derived key from `AUTH_SECRET`; verify unit tests round-trip a token, reject tampered ciphertext, and reject a different secret.

## 2. Invite service and copy API

- [x] 2.1 Update invite creation to store the encrypted token alongside the hash, and update invite listing to return `canCopyLink` without exposing the ciphertext or URL; verify integration tests assert the database stores no plaintext token and the list payload contains no secret.
- [x] 2.2 Add a service that returns the original registration URL for a pending invite, handling missing, used, revoked, legacy-no-token, and decryption-failure cases with typed errors; verify service tests cover every outcome and confirm copying leaves the invite pending.
- [x] 2.3 Add `GET /api/admin/invites/[id]/link` guarded by `withSuperAdmin`; verify integration tests return 401 unauthenticated, 403 for a regular account, 200 with the original URL for the super admin, and the expected 404/409 states without mutating the invite.

## 3. Invite table UI

- [x] 3.1 Add the per-row Copy link action and copied/error/unavailable states to `AccountAdmin`, extend the `Invite` client type with `canCopyLink`, and add English and Greek messages; verify component tests cover pending copy success, legacy unavailable, and no action for used invites.
- [x] 3.2 Add an E2E test that creates an invite, reloads the account directory, copies the pending invite from its row, and registers with that same URL; verify clipboard content matches the original creation URL and the invite becomes used after registration.

## 4. Documentation and verification

- [x] 4.1 Update `docs/account-administration.md` with Copy link behavior, legacy pending invites, and the `AUTH_SECRET` rotation consequence; verify the documented controls match the implemented endpoint and UI.
- [x] 4.2 Run `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run test:integration`, `npx playwright test`, and `npm run build`; resolve every failure before marking the change complete.

## Workflow follow-up

- Archive the change after review and a full verification pass.
- Verify `openspec/specs/account-administration/spec.md` reflects the modified invite requirement.
