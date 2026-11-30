# Account administration

The first teacher account created on a deployment is the permanent super admin. It manages registration and accounts from `/[locale]/admin/users`; the Users link in the admin header is visible only to that account. The page never shows another account's classes, lessons, results, or files.

## Public registration

Public registration is enabled by default. When it is on, an unknown username submitted on the login page creates and activates an account immediately, with no e-mail or SMS verification.

The super admin can disable public registration with the switch on the Users page. Existing accounts can still sign in while registration is closed; only unknown usernames are blocked.

## Invite links

Invite links let one person register while public registration is closed:

1. Select **Create invite** on the Users page.
2. Copy the URL shown. It is displayed only once; the database stores only its hash.
3. Send the URL to the person.
4. The invite is consumed by the first successful account creation and cannot be reused.
5. Select **Revoke** on a pending invite to invalidate it before it is used.

Invite URLs open `/[locale]/login?invite=<token>`. A supplied invite is validated even when public registration is enabled, so a mistyped or already-used link never silently falls back to public registration. Invites do not expire automatically.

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
