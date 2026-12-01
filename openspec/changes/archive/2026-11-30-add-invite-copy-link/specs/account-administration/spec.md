# Spec Delta

## MODIFIED Requirements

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
