# Spec Delta

## MODIFIED Requirements

### Requirement: Name-only student entry

The system SHALL require a display name before a student starts a lesson, SHALL NOT require an account, email, or password, and SHALL offer optional student account creation and login on the student entry screen.

#### Scenario: Enter a name

- **WHEN** a student opens a valid share link and submits a non-empty name
- **THEN** the system stores the name for that student's session and opens the lesson

#### Scenario: Empty name rejected

- **WHEN** the student submits a blank name
- **THEN** the system asks for a name and does not start the lesson

#### Scenario: Returning student

- **WHEN** the same browser revisits the same lesson link, including after the student session has expired or been cleared
- **THEN** the previously entered name is offered from browser-local storage and can be confirmed or changed

#### Scenario: Account actions offered

- **WHEN** the student entry form is shown
- **THEN** the student can choose to create a new account or log in with an existing Student ID and PIN

#### Scenario: Account not required

- **WHEN** a student does not create or log into an account
- **THEN** the school, name, and start controls remain available and the lesson can still be opened as a guest

## ADDED Requirements

### Requirement: Student account entry actions

The system SHALL present create-account and login actions on the student entry screen, SHALL complete account creation or login without leaving the entry flow, and SHALL start the lesson with the account's stored school and name.

#### Scenario: Create account succeeds

- **WHEN** a student chooses create account and submits a valid school and name
- **THEN** the system shows the issued Student ID and PIN, signs the student in, and lets the student continue to the lesson

#### Scenario: Login succeeds

- **WHEN** a student logs in with a valid Student ID and PIN
- **THEN** the system fills the school and name from the account and opens the lesson

#### Scenario: Login failure stays on entry

- **WHEN** a student submits invalid login credentials
- **THEN** the system shows an error on the entry screen and does not start the lesson

#### Scenario: Account identity shown

- **WHEN** a student is signed in to a student account while on the entry screen or in the lesson
- **THEN** the system shows the student's name and Student ID and keeps the school visible

#### Scenario: Sign out of the account

- **WHEN** the signed-in student chooses to sign out
- **THEN** the student account session ends and the entry flow returns to guest name-and-school entry without deleting the account

#### Scenario: Codes cannot be recovered after leaving

- **WHEN** the student leaves the account-creation confirmation without recording the PIN
- **THEN** the system does not display the PIN again on later visits
