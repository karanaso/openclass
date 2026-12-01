# account-administration Specification

## Purpose
Give the first account the controls needed to govern who may join the deployment, which accounts can sign in, and when an account and its workspace should be removed.

## Requirements

### Requirement: Super-admin designation

The first account successfully created on a deployment SHALL be the super admin, SHALL be the only super admin, and SHALL retain that role. The super admin SHALL NOT disable or delete itself, and no client request SHALL grant or revoke super-admin status.

#### Scenario: First account becomes super admin

- **WHEN** the first account is created after the upgrade, whether or not it inherits pre-existing classes
- **THEN** that account is marked as the super admin and can open the account directory

#### Scenario: Later accounts are regular accounts

- **WHEN** any account after the first is created
- **THEN** it is a regular account without access to the account directory or registration controls

#### Scenario: Super admin cannot disable itself

- **WHEN** the super admin requests that its own account be disabled
- **THEN** the system rejects the request and the account remains active

#### Scenario: Super admin cannot delete itself

- **WHEN** the super admin requests deletion of its own account
- **THEN** the system rejects the request and the account and workspace remain intact

#### Scenario: Client cannot grant super-admin status

- **WHEN** a registration or account request includes a field attempting to set super-admin status
- **THEN** the system ignores or rejects that field and only the first-account rule determines the super admin

### Requirement: Super-admin account directory

The system SHALL provide a super-admin-only directory listing every account with its username, creation date, disabled status, and super-admin marker, and SHALL NOT include any account's classes, lessons, results, or other tenant content in that directory.

#### Scenario: Super admin lists accounts

- **WHEN** the super admin opens the account directory
- **THEN** every account is listed with username, creation date, status, and super-admin marker

#### Scenario: Regular account is denied

- **WHEN** an authenticated regular account requests the account directory or its API
- **THEN** the system responds with access denied and returns no account list

#### Scenario: Unauthenticated request is denied

- **WHEN** a request without a valid session requests the account directory or its API
- **THEN** the system responds as unauthenticated and returns no account data

#### Scenario: Disabled accounts remain listed

- **WHEN** an account is disabled
- **THEN** the super admin still sees it in the directory with its disabled status

### Requirement: Global registration switch

The system SHALL provide a persisted global registration switch that is enabled by default, can be changed only by the super admin, and controls whether unknown usernames may register without an invite. The switch SHALL NOT affect sign-in for existing accounts.

#### Scenario: Registration enabled by default

- **WHEN** a deployment has just received this change
- **THEN** unknown usernames may register without an invite

#### Scenario: Super admin disables public registration

- **WHEN** the super admin turns the registration switch off
- **THEN** later attempts to register an unknown username without a valid invite are rejected and no account is created

#### Scenario: Super admin re-enables public registration

- **WHEN** the super admin turns the registration switch on
- **THEN** unknown usernames may register without an invite again

#### Scenario: Existing accounts are unaffected

- **WHEN** public registration is disabled and a registered account signs in with correct credentials
- **THEN** the system signs it in normally

#### Scenario: Regular account cannot change the switch

- **WHEN** an authenticated regular account attempts to change the registration switch
- **THEN** the system denies the request and the switch keeps its current value

#### Scenario: Switch persists

- **WHEN** the super admin changes the registration switch and later reloads the account directory
- **THEN** the stored value is shown and enforced

### Requirement: Single-use invite links

The system SHALL let the super admin create, copy, and revoke single-use invite links. It SHALL store a validation hash and an encrypted copy of each new token, SHALL expose the original URL only to the super admin for a pending invite, and SHALL consume an invite only when the invited account is created.

#### Scenario: Super admin creates an invite

- **WHEN** the super admin creates an invite
- **THEN** the system returns a registration URL containing a unique token and records the invite as pending with its validation hash and encrypted token copy

#### Scenario: Copy link returns the original URL

- **WHEN** the super admin selects Copy link for a pending invite with a recoverable token
- **THEN** the system returns the same registration URL that was returned when the invite was created

#### Scenario: Copy link survives a reload

- **WHEN** the super admin reloads the account directory and copies a pending invite
- **THEN** the original registration URL is available without creating or rotating the invite

#### Scenario: Copy does not consume the invite

- **WHEN** the super admin copies a pending invite link one or more times
- **THEN** the invite remains pending and the copied URL remains valid for registration

#### Scenario: Copy is unavailable for used or revoked invites

- **WHEN** the super admin views a used or revoked invite
- **THEN** no usable Copy link action is offered for that invite

#### Scenario: Legacy pending invite has no recoverable link

- **WHEN** a pending invite created before this change has no encrypted token copy
- **THEN** the system explains that its link cannot be recovered, while leaving the invite usable for registration and allowing the super admin to revoke it and create a replacement

#### Scenario: Secret rotation makes pending links uncopyable

- **WHEN** `AUTH_SECRET` changes after an invite was created
- **THEN** copying that pending invite fails, while an already-sent invite URL still validates through its stored hash

#### Scenario: Pending invites are listed

- **WHEN** the super admin opens the invite controls
- **THEN** pending and used invites are listed with their status and creation date

#### Scenario: Invite list does not reveal tokens

- **WHEN** the super admin opens the account directory
- **THEN** pending and used invites are listed with their status and creation date without any secret token in the listing payload

#### Scenario: Invite works while registration is disabled

- **WHEN** a person opens a valid pending invite URL and completes registration while the public switch is off
- **THEN** the account is created and activated, the invite is marked used, and the person is signed in

#### Scenario: Invite cannot be reused

- **WHEN** a registration attempt presents an invite that is already marked used
- **THEN** the system rejects the attempt as an invalid invite and creates no account

#### Scenario: Super admin revokes an invite

- **WHEN** the super admin revokes a pending invite
- **THEN** later registration attempts with that invite are rejected and create no account

#### Scenario: Regular account cannot manage invites

- **WHEN** an authenticated regular account attempts to create, list, copy, or revoke invites
- **THEN** the system denies the request and no invite changes or tokens are returned

### Requirement: Account disable and re-enable

The system SHALL let the super admin disable and re-enable any account except its own. A disabled account SHALL NOT sign in, its existing sessions SHALL be rejected on the next request, and a re-enabled account SHALL regain sign-in.

#### Scenario: Disabled account cannot sign in

- **WHEN** a disabled account submits its correct username and password
- **THEN** the system rejects the attempt as disabled and creates no session

#### Scenario: Existing session stops working

- **WHEN** the super admin disables an account that currently has a valid session
- **THEN** that account's next admin request is treated as unauthenticated

#### Scenario: Re-enabled account signs in again

- **WHEN** the super admin re-enables a disabled account and the account signs in with correct credentials
- **THEN** the system creates a session and restores normal access

#### Scenario: Regular account cannot disable others

- **WHEN** an authenticated regular account attempts to disable or re-enable another account
- **THEN** the system denies the request and no account status changes

### Requirement: Account deletion

The system SHALL delete another account only when the super admin explicitly confirms it, SHALL remove the account's classes, lessons, generated content, attempts, jobs, and stored artifacts, and SHALL invalidate its active sessions. The super admin's own account SHALL NOT be deletable.

#### Scenario: Confirmed deletion removes the workspace

- **WHEN** the super admin confirms deletion of another account
- **THEN** the account and all of its classes, lessons, generated content, attempts, and stored files are removed

#### Scenario: Deletion is cancelled

- **WHEN** the super admin dismisses the deletion confirmation
- **THEN** the account and every record belonging to it remain unchanged

#### Scenario: Active session after deletion

- **WHEN** a deleted account makes an admin request with its old session cookie
- **THEN** the system treats the request as unauthenticated and returns no data

#### Scenario: Deletion during processing

- **WHEN** the super admin deletes an account while one of its lessons is processing
- **THEN** the system cancels or discards pending jobs for that account and publishes no artifacts afterward

#### Scenario: Regular account cannot delete accounts

- **WHEN** an authenticated regular account attempts to delete another account
- **THEN** the system denies the request and no account or workspace is removed
