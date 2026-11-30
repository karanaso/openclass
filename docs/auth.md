# Teacher authentication

The platform uses database-backed teacher accounts. Each username is a separate tenant, and the first account created on a deployment is the super admin.

## Registration

The login page doubles as registration: submit a username, a password of at least 8 characters, and the same password in the confirmation field.

- An existing username signs in with its password.
- A new username is created and activated immediately when public registration is enabled or the request carries a valid invite.
- No e-mail, SMS, or external identity provider is involved.
- Usernames are 3–32 letters, digits, underscores, or hyphens and are case-insensitive.

## Super admin controls

The first account is the permanent super admin. From **Admin → Users** it can:

- Turn public registration on or off. The default is on; existing accounts can always sign in.
- Create a single-use invite URL that bypasses a disabled registration switch. The URL is shown once at creation, stored only as a hash, and can be revoked before use.
- Disable or re-enable another account. Disabled accounts cannot sign in, and existing sessions are rejected on the next request.
- Permanently delete another account after typing its username to confirm. Deletion removes the account's classes, lessons, generated content, attempts, jobs, and stored files.

The super admin cannot disable or delete its own account, and no API can transfer super-admin status.

## Session behavior

- Signed JWT in the `teacher_session` cookie, HS256 with `AUTH_SECRET`.
- The token carries the account id and username; every admin request loads the account and rejects missing or disabled accounts.
- `HttpOnly`, `SameSite=Lax`, `Secure` in production, 7-day absolute expiry.
- Logout clears the cookie. Tampered, expired, and role-only legacy tokens are rejected.
- Admin pages redirect to `/[locale]/login`; admin APIs return HTTP 401.

## Throttling and CSRF

- Failed logins are counted per client IP (`login:fail:<ip>`) and per username (`login:fail:user:<username>`) in Redis, with the window configured by `LOGIN_MAX_FAILURES` and `LOGIN_WINDOW_SECONDS`. Exceeding either limit returns HTTP 429 with `Retry-After`.
- Successful login clears both counters.
- Admin mutations verify the `Origin` header against the request origin and `APP_BASE_URL`. Cross-origin mutations are rejected.
- Security headers (CSP, frame denial, nosniff, referrer policy) are set globally in `next.config.ts`.

## Configuration and recovery

Required:

- `AUTH_SECRET` with at least 32 characters (`openssl rand -base64 48`)

`TEACHER_PASSWORD` and `TEACHER_PASSWORD_HASH` are no longer used. Accounts live in the database.

There is no self-service password reset because the product has no e-mail or SMS channel. A forgotten super-admin password requires operator-assisted database recovery. Rotating `AUTH_SECRET` invalidates every session; everyone must sign in again.
