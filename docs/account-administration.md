# Account administration

The first teacher account created on a deployment is the permanent super admin. It manages registration and accounts from `/[locale]/admin/users`; the Users link in the admin header is visible only to that account. The page never shows another account's classes, lessons, results, or files.

## Public registration

Public registration is enabled by default. When it is on, an unknown username submitted on the login page creates and activates an account immediately, with no e-mail or SMS verification.

The super admin can disable public registration with the switch on the Users page. Existing accounts can still sign in while registration is closed; only unknown usernames are blocked.

## Invite links

Invite links let one person register while public registration is closed:

1. Select **Create invite** on the Users page.
2. Copy the URL shown and send it to the person.
3. The invite stays **Pending** until it is used. Select **Copy link** on a pending row to copy the same URL again after a reload; copying does not rotate or consume the invite.
4. The invite is consumed by the first successful account creation and cannot be reused.
5. Select **Revoke** on a pending invite to invalidate it before it is used.

The database stores a validation hash and an encrypted copy of each new invite token. The account list never includes the token or URL; the Copy link action fetches the original URL from a super-admin-only endpoint.

Invite URLs open `/[locale]/login?invite=<token>`. A supplied invite is validated even when public registration is enabled, so a mistyped or already-used link never silently falls back to public registration. Invites do not expire automatically.

Pending invites created before encrypted token recovery was added cannot be copied; revoke them and create a replacement. Already-sent URLs for those invites remain valid. Rotating `AUTH_SECRET` also makes older pending invites uncopyable, while already-sent links continue to validate through their stored hash.

## Account status

The account table lists username, creation date, status, and the super-admin marker.

- **Disable** blocks sign-in and causes the account's existing session to be rejected on its next admin request.
- **Enable** restores sign-in.
- The super admin row has no disable or delete actions.

## Account deletion

Deleting an account is permanent. The super admin must type the target username into the confirmation dialog before the delete button becomes active.

Deletion removes:

- the account row and its username;
- every class and lesson it owns;
- cards, questions, resources, attempts, drafts, deck views, and share links through the database cascade;
- queued generation jobs;
- stored PDFs and generated media under `lessons/<lessonId>`.

The deleted account's old session is rejected on its next request. The super admin cannot delete its own account. Deletion does not remove invites created by the super admin because the super admin cannot be deleted.

## Recovery limits

There is no self-service password reset, no e-mail/SMS recovery, and no second super admin. Losing the super admin's password requires operator access to the database. Rotating `AUTH_SECRET` invalidates all sessions but does not reset passwords.
