# Spec Delta

## MODIFIED Requirements

### Requirement: Tenant-safe student access

The system SHALL resolve student share links and 9-digit lesson access codes without requiring a student account, SHALL allow an optional student account login on the student entry screen, and SHALL expose only the lesson that the presented token or code identifies.

#### Scenario: Share link from one tenant

- **WHEN** a student opens a share link created by any account
- **THEN** the system opens the linked lesson in its normal student experience without requiring a teacher account or forcing student account login

#### Scenario: Access code from one tenant

- **WHEN** a student submits a valid 9-digit lesson access code
- **THEN** the system resolves the lesson regardless of which account owns it

#### Scenario: Optional student account login

- **WHEN** a student chooses to log in to a student account from the entry screen
- **THEN** the account's stored school and name are used for that lesson session without granting access to any teacher workspace

#### Scenario: Token does not grant admin access

- **WHEN** a client presents only a student share token or access code to an admin endpoint
- **THEN** the system treats the request as unauthenticated and returns no admin data

## ADDED Requirements

### Requirement: System-wide student identity boundary

The system SHALL treat student accounts and Student IDs as system-wide identities that are independent of any teacher workspace, and SHALL limit every teacher's view of a student to the attempts recorded in that teacher's own classes.

#### Scenario: Student identity is not tenant-owned

- **WHEN** a student account is created or a Student ID is assigned
- **THEN** the account belongs to no teacher workspace and the ID remains the same across lessons owned by different teachers

#### Scenario: Teacher sees only own-class activity

- **WHEN** a teacher searches for a student or opens student results
- **THEN** the teacher sees only attempts from classes that teacher owns and no activity from another teacher's classes

#### Scenario: Student ID does not grant teacher access

- **WHEN** a client presents only a Student ID or PIN to an admin endpoint
- **THEN** the system treats the request as unauthenticated and returns no admin data

#### Scenario: Account credentials stay private

- **WHEN** a teacher views search results, lesson results, class results, or CSV exports
- **THEN** no plaintext PIN or PIN hash for any student account is exposed
