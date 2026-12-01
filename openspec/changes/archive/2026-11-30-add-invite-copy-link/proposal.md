# Proposal

## Why

The invites table is intentionally hash-only, so once the one-time creation panel is gone the super admin cannot retrieve a pending invite URL. That forces creating a duplicate invite whenever the original message is lost. The super admin needs a persistent Copy link action for pending invites.

## What Changes

- Store an encrypted copy of each new invite token alongside the existing validation hash.
- Encrypt tokens with AES-256-GCM using a key derived from `AUTH_SECRET`; never expose plaintext tokens in the database.
- Add a super-admin-only endpoint that returns the original registration URL for a pending invite with a recoverable token.
- Add a Copy link button to each pending invite row in the account directory.
- Keep used and revoked invites without a copy action. Legacy pending invites created before this change have no recoverable token and show an explanatory unavailable state instead of a broken button.
- Keep invite listing metadata-only; tokens are returned only by the dedicated copy endpoint.
- Document the `AUTH_SECRET` rotation consequence: pending invites remain usable through already-sent URLs, but cannot be re-copied after the secret changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-administration`: invite links gain a super-admin-only Copy link action backed by an encrypted recoverable token for pending invites.

## Impact

- **Data model**: `RegistrationInvite.tokenEncrypted` nullable column; migration adds it without touching existing rows.
- **Crypto**: a small authenticated-encryption utility deriving a key from `AUTH_SECRET`.
- **Services/API**: `src/server/services/registration-invites.ts` creates encrypted tokens and decrypts on demand; new `GET /api/admin/invites/[id]/link` route guarded by `withSuperAdmin`.
- **UI**: `src/components/admin/account-admin.tsx` adds a Copy link action to pending invite rows, with copied/error/unavailable states.
- **Messages/docs**: new English and Greek copy plus updates to `docs/account-administration.md`.
- **Tests**: crypto round-trip/tamper tests, service and API authorization tests, and an E2E copy assertion.
- **Compatibility**: existing pending invites remain valid for registration but cannot be re-copied; the super admin can revoke and replace them.
