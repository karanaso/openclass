# teacher-auth Specification

## Purpose

Restrict every class, lesson, generation, and results action to an authenticated teacher account.

## Requirements

### Requirement: Protected admin routes

The system SHALL require a valid teacher session for all admin pages and admin API endpoints, including class management, uploads, generation actions, share-link management, and results.

#### Scenario: Unauthenticated page request

- **WHEN** a request without a valid session targets an admin page
- **THEN** the system redirects to the login page and preserves the requested destination for after login

#### Scenario: Unauthenticated API request

- **WHEN** a request without a valid session targets an admin API endpoint
- **THEN** the system responds with HTTP 401 and no admin data

#### Scenario: Student token used on admin route

- **WHEN** a request carrying only a student share token targets an admin endpoint
- **THEN** the system treats it as unauthenticated and responds with HTTP 401

### Requirement: Session lifecycle

The system SHALL issue an HttpOnly, Secure, SameSite session cookie with a bounded lifetime, and SHALL invalidate the session on logout.

#### Scenario: Session expiry

- **WHEN** an admin request arrives with an expired or tampered session cookie
- **THEN** the system rejects it as unauthenticated and requires login again

#### Scenario: Logout

- **WHEN** the teacher selects logout
- **THEN** the system clears the session cookie and subsequent admin requests are unauthenticated

### Requirement: Login throttling

The system SHALL rate-limit failed login attempts independently per client address and per username, and SHALL apply a temporary lockout to whichever scope exceeds its threshold.

#### Scenario: Repeated failures

- **WHEN** a client exceeds the configured number of failed login attempts within the configured window
- **THEN** further attempts are rejected with HTTP 429 and a retry-after indication until the window expires

#### Scenario: Repeated failures against one username

- **WHEN** failed attempts against a single username exceed the configured threshold within the configured window
- **THEN** further attempts for that username are rejected with HTTP 429 until the window expires, even when a correct password is supplied

#### Scenario: Successful login resets counter

- **WHEN** the teacher authenticates successfully before the failure threshold is reached
- **THEN** the failure counters for that client address and that username are cleared

#### Scenario: One locked username does not lock others

- **WHEN** a username is locked out after repeated failures
- **THEN** attempts for a different username are limited only by their own counters and the client-address counter

### Requirement: Username and password accounts

The system SHALL authenticate each teacher with a unique username and a password stored only as a salted Argon2 hash. Usernames SHALL be unique case-insensitively and SHALL consist of 3 to 32 letters, digits, underscores, or hyphens. Passwords SHALL be 8 to 128 characters. No e-mail address, phone number, or external identity provider SHALL be required.

#### Scenario: Successful sign-in

- **WHEN** a registered account submits its username and correct password
- **THEN** the system creates an authenticated session and redirects to the admin area

#### Scenario: Username case is ignored

- **WHEN** an account registered as `Maria` signs in with `maria`
- **THEN** the system authenticates the same account

#### Scenario: Wrong password

- **WHEN** a registered username is submitted with an incorrect password
- **THEN** the system rejects the attempt with a generic error and creates no session

#### Scenario: Disabled account

- **WHEN** an account that the super admin has disabled submits its correct username and password
- **THEN** the system rejects the attempt as disabled and creates no session

#### Scenario: Invalid username format

- **WHEN** a username shorter than 3 characters, longer than 32 characters, or containing characters other than letters, digits, underscores, or hyphens is submitted
- **THEN** the system rejects the request with a validation message and creates no session

#### Scenario: Weak password rejected

- **WHEN** a password shorter than 8 characters is submitted
- **THEN** the system rejects the request with a validation message and creates no account or session

### Requirement: Automatic registration and activation

The system SHALL create and activate an account when an unknown username is submitted with a valid password and matching confirmation while public registration is enabled, SHALL sign the new account in without e-mail, SMS, or other verification, and SHALL NOT change an existing account's password through this flow.

#### Scenario: Unknown username registers and signs in

- **WHEN** an unknown username is submitted with a password of at least 8 characters and the same password in the confirmation field while public registration is enabled
- **THEN** the system creates an active account, starts a session for it, and redirects to the admin area

#### Scenario: Password confirmation mismatch

- **WHEN** the password and confirmation fields differ
- **THEN** the system rejects the request with a validation message and creates no account

#### Scenario: Known username is not duplicated

- **WHEN** an existing username is submitted with its correct password
- **THEN** the system signs in the existing account and creates no additional account

#### Scenario: Known username with wrong password is not reset

- **WHEN** an existing username is submitted with an incorrect password
- **THEN** the system rejects the attempt, keeps the stored password unchanged, and creates no session

#### Scenario: New account is active immediately

- **WHEN** an account is registered through the sign-in form
- **THEN** it can sign in again immediately and is not held in a pending, unverified, or inactive state

#### Scenario: Registration disabled blocks unknown usernames

- **WHEN** an unknown username is submitted without a valid invite while public registration is disabled
- **THEN** the system rejects the request as registration disabled and creates no account or session

#### Scenario: Existing accounts sign in while registration is disabled

- **WHEN** a registered account submits its correct credentials while public registration is disabled
- **THEN** the system signs it in normally and the registration switch has no effect on the session

### Requirement: Invite-link registration

The system SHALL allow an unknown username to register with a valid unused invite even while public registration is disabled. An invite SHALL be consumed only when the account is created, and an invalid, used, or revoked invite SHALL create no account.

#### Scenario: Valid invite bypasses a disabled switch

- **WHEN** an unknown username completes registration with a valid unused invite while public registration is disabled
- **THEN** the system creates and activates the account, consumes the invite, and signs the new account in

#### Scenario: Invite is single-use

- **WHEN** a second registration attempt uses an invite that already created an account
- **THEN** the system rejects the attempt as an invalid invite and creates no second account

#### Scenario: Revoked invite is rejected

- **WHEN** a registration attempt uses an invite the super admin has revoked
- **THEN** the system rejects the attempt and creates no account

#### Scenario: Invalid invite is rejected

- **WHEN** an unknown username supplies an invite token that does not exist, even while public registration is enabled
- **THEN** the system rejects the attempt as an invalid invite and creates no account

#### Scenario: Existing sign-in does not consume an invite

- **WHEN** a registered account signs in successfully while also supplying a valid unused invite
- **THEN** the system signs in the existing account and leaves the invite unused

### Requirement: Account-bound sessions

The system SHALL bind each teacher session to the authenticated account, SHALL resolve the account on every admin request, and SHALL reject a session whose account no longer exists or has been disabled.

#### Scenario: Session identifies its account

- **WHEN** an admin request carries a valid session cookie
- **THEN** the system resolves the session to exactly one account and scopes the request to that account

#### Scenario: Account no longer exists

- **WHEN** a valid session cookie refers to an account that has been deleted
- **THEN** the system treats the request as unauthenticated and creates no admin data

#### Scenario: Account disabled during a session

- **WHEN** a valid session cookie refers to an account that the super admin has disabled
- **THEN** the next admin request is treated as unauthenticated and returns no admin data
