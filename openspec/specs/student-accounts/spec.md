# student-accounts Specification

## Purpose

Give each student an optional, system-wide account identified by a numeric Student ID and a secret numeric PIN, so a student can log in consistently and their school, name, and attempts stay linked to one stable identity.

## Requirements

### Requirement: Optional student account creation

The system SHALL let a student create a student account from the student entry screen, SHALL store the submitted school and display name under that account, and SHALL NOT require an account to enter a lesson.

#### Scenario: Create an account from entry

- **WHEN** a student chooses to create an account and submits a valid school and name
- **THEN** the system creates a student account storing that school and name and signs the student in

#### Scenario: Guest entry remains available

- **WHEN** a student starts a lesson without creating or logging into an account
- **THEN** the lesson opens with the existing guest name-and-school behavior and no account is created

#### Scenario: Invalid account details rejected

- **WHEN** the submitted school or name is blank or exceeds its allowed length
- **THEN** the system rejects account creation and asks for a valid school and name

#### Scenario: Account creation does not require contact details

- **WHEN** a student creates an account
- **THEN** no email address, phone number, or other contact detail is requested

### Requirement: System-wide numeric Student ID

The system SHALL assign every student account a numeric Student ID that is unique across the entire system, SHALL display that ID to the student at account creation, and SHALL keep it stable for the life of the account.

#### Scenario: Two identifiers issued

- **WHEN** a student account is created
- **THEN** the system issues a numeric Student ID and a separate numeric PIN

#### Scenario: IDs are system-wide

- **WHEN** accounts are created in different classes, schools, or teacher workspaces
- **THEN** no two accounts receive the same Student ID

#### Scenario: ID is stable

- **WHEN** a student logs in again or completes further lessons
- **THEN** the same Student ID is reported and linked to those attempts

#### Scenario: ID exposed only after creation or login

- **WHEN** an account is created or a student logs in successfully
- **THEN** the system shows the student their Student ID so it can be recorded

### Requirement: Secret numeric PIN

The system SHALL generate a numeric PIN for each student account, SHALL store only a one-way hash of the PIN, SHALL show the PIN to the student when the account is created, and SHALL NOT reveal the PIN again through any read operation.

#### Scenario: PIN issued once

- **WHEN** a student account is created
- **THEN** the numeric PIN is shown once and only a hash is stored

#### Scenario: PIN not readable later

- **WHEN** any request reads account, results, or directory data
- **THEN** the response contains no plaintext PIN and no PIN hash

#### Scenario: PIN required for login

- **WHEN** a student attempts to log in with a correct Student ID but an incorrect PIN
- **THEN** the system rejects the login without revealing whether the ID or the PIN was wrong

### Requirement: Student login

The system SHALL let a student log in from the student entry screen using their Student ID and PIN, and SHALL restore the account's school and name for the lesson session after a successful login.

#### Scenario: Successful login

- **WHEN** a student submits a valid Student ID and PIN
- **THEN** the system signs the student in and uses the account's school and name to open the lesson

#### Scenario: Unknown ID

- **WHEN** a student submits a Student ID that no account owns
- **THEN** the system rejects the login with a generic invalid-credentials message

#### Scenario: Rate-limited guesses

- **WHEN** repeated failed logins come from the same client
- **THEN** the system throttles further attempts and tells the student to wait before trying again

#### Scenario: Login does not change identity

- **WHEN** a student logs in with an existing account
- **THEN** the stored school and name are used as-is and are not overwritten by client-supplied values
