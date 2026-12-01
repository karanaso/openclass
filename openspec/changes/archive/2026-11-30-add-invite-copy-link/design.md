# Design

## Context

See `proposal.md` for motivation and the `account-administration` delta for required behavior.

Current state:

- `RegistrationInvite` stores `tokenHash` only. Creation returns the URL once; after that the token is unrecoverable.
- `GET /api/admin/invites` returns invite metadata without secrets.
- `AccountAdmin` renders an invite table with Created, Status, Used by, and a Revoke action for pending rows.
- Registration validates an invite by hashing the presented token and matching `tokenHash`.
- `AUTH_SECRET` already protects sessions and is required at startup.

## Goals / Non-Goals

**Goals:**

- Let the super admin copy the original URL of any pending invite after a reload.
- Keep invite tokens unreadable from the database alone.
- Keep invite listings metadata-only and expose a token only through an explicit copy request.
- Leave already-issued invite URLs working across this change.
- Handle pre-change invites that have no recoverable token without breaking the table.

**Non-Goals:**

- Changing invite issuance, single-use consumption, revocation, or expiry behavior.
- Recovering links for existing hash-only invites.
- Sharing invite links with regular accounts or exposing them in the general listing payload.
- Adding an audit log or per-invite expiry.

## Decisions

### 1. Add a nullable encrypted-token column and do not backfill

Extend `RegistrationInvite` with `tokenEncrypted String?`.

- New invites write both `tokenHash` (for validation) and `tokenEncrypted` (for recovery).
- The migration adds a nullable column only. Existing rows keep `NULL` because the original token cannot be reconstructed from its hash.
- The account-directory list computes `canCopyLink = Boolean(tokenEncrypted)` without returning the ciphertext.

Why nullable: a required column would force inventing tokens for existing invites and could invalidate already-sent links. Nullable makes the legacy state explicit and lets the UI explain it.

### 2. Encrypt with AES-256-GCM using a key derived from `AUTH_SECRET`

Add a small server-only utility, for example `src/server/auth/secret-box.ts`, with:

- Key derivation: HKDF-SHA256 over `AUTH_SECRET` with a fixed context string such as `lessonlab:invite-token:v1`, producing 32 bytes.
- Encryption: random 12-byte IV, AES-256-GCM, output encoded as a versioned string containing the IV, auth tag, and ciphertext (base64url).
- Decryption: parse the version, derive the same key, verify the auth tag, and return the plaintext; malformed or wrong-key values throw a typed error.

Why authenticated encryption: it prevents tampering with stored ciphertext and keeps the token confidential at rest. Why HKDF rather than using `AUTH_SECRET` bytes directly: it separates the invite-encryption key from JWT signing and gives a stable versioned context for future key changes.

Alternatives rejected:

- **Plaintext token column** — simplest, but a database read or backup leak exposes usable invite links.
- **Rotate the token whenever Copy is clicked** — preserves hash-only storage but silently invalidates a link the super admin may already have sent.
- **Store the URL in the browser only** — disappears on reload, which is the problem being fixed.

### 3. Add a dedicated super-admin copy endpoint

Add `GET /api/admin/invites/[id]/link` guarded by `withSuperAdmin`:

1. Load the invite by id.
2. Return `404` if it does not exist.
3. If `usedAt` or `revokedAt` is set, return `409 invite_not_pending` and no URL.
4. If `tokenEncrypted` is null, return `409 invite_link_unavailable`.
5. Decrypt the token, rebuild the URL with the same helper used at creation, and return `{ url }`.
6. If decryption fails because `AUTH_SECRET` changed or the value is malformed, return `409 invite_link_unavailable` rather than a 500.

Why a dedicated endpoint instead of adding URLs to `GET /api/admin/invites`: listings stay metadata-only, tokens are fetched only when the super admin explicitly asks to copy, and the existing list response remains safe to cache/serialize/log. The endpoint is a read and does not mutate or consume the invite.

The URL builder currently local inside `registration-invites.ts` is extracted into a shared helper so creation and copy cannot drift.

### 4. Add a per-row Copy link action with explicit states

`AccountAdmin` adds an Actions cell to each invite row:

- **Pending + `canCopyLink`** → enabled **Copy link** button.
- **Pending + no encrypted token** → disabled button with an explanation that the link predates the feature and a replacement invite is needed.
- **Used / revoked** → no copy action.
- **On click** → fetch the link endpoint, write the returned URL to the clipboard, and show a transient Copied state.
- **On failure** → show the localized copy failure, and for `invite_link_unavailable` show the replacement guidance.

The list response adds `canCopyLink` only; it never includes `tokenEncrypted`, a token, or a URL. New message keys are added to both `messages/en.json` and `messages/el.json`.

### 5. Keep validation on the existing hash

Registration continues to hash the presented token and match `tokenHash`. The encrypted copy is recovery data only and is never queried during registration. This means rotating `AUTH_SECRET` does not invalidate already-sent invite URLs; it only makes pending invites uncopyable through the admin UI.

## Risks / Trade-offs

- **Database compromise exposes copyable pending invites** → Tokens are encrypted, but the key lives in the deployment environment. Mitigate with super-admin-only retrieval, no listing exposure, and the existing single-use/revoke controls.
- **Super-admin account compromise** → That account can already create and manage invites; copy adds little new authority. Mitigate by keeping the copy endpoint behind `requireSuperAdmin` and not exposing tokens in the list.
- **`AUTH_SECRET` rotation** → Pending invites become uncopyable. Already-sent URLs still work because validation uses the hash. Document this and surface `invite_link_unavailable` with replacement guidance.
- **Legacy pending invites** → They cannot be copied. The UI must explain rather than show a broken action; revoke and replace is the migration path.
- **Clipboard permissions** → Browser clipboard writes can fail outside a secure context. Show a copy failure message rather than silently doing nothing.
- **Log leakage** → Ensure tokens and ciphertext are not logged; the existing logger already redacts token-shaped fields, and the copy route should not log the URL.

## Migration Plan

1. Add the nullable `tokenEncrypted` column via Prisma migration.
2. Deploy the app. New invites store encrypted tokens immediately.
3. Existing pending invites remain valid for registration but show the copy-unavailable state. The super admin may revoke and recreate them.
4. Rollback: the prior app ignores the extra nullable column and continues validating `tokenHash`. No data conversion is required.
5. Rotating `AUTH_SECRET` after rollout makes old encrypted tokens undecryptable; plan invite rotation alongside secret rotation if pending invites matter.

## Open Questions

None.
