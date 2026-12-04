# Spec Delta

## MODIFIED Requirements

### Requirement: Name-only student entry

The system SHALL require a display name before a student starts a lesson and SHALL NOT require an account, email, or password.

#### Scenario: Enter a name

- **WHEN** a student opens a valid share link and submits a non-empty name
- **THEN** the system stores the name for that student's session and opens the lesson

#### Scenario: Empty name rejected

- **WHEN** the student submits a blank name
- **THEN** the system asks for a name and does not start the lesson

#### Scenario: Returning student

- **WHEN** the same browser revisits the same lesson link, including after the student session has expired or been cleared
- **THEN** the previously entered name is offered from browser-local storage and can be confirmed or changed

### Requirement: School at student entry

The system SHALL require a non-empty school name before a student starts a lesson, SHALL present the school field directly above the display-name field, and SHALL remember the submitted school for return visits.

#### Scenario: Enter a school and name

- **WHEN** a student opens a valid share link and submits a non-empty school and name
- **THEN** the system stores both for the student's session and opens the lesson

#### Scenario: School field placement

- **WHEN** the student entry form is shown
- **THEN** the school text field appears directly above the display-name field

#### Scenario: Empty school rejected

- **WHEN** the student submits a blank school
- **THEN** the system asks for a school and does not start the lesson

#### Scenario: Oversized school rejected

- **WHEN** the student submits a school longer than 120 characters
- **THEN** the system rejects the submission and asks for a school of up to 120 characters

#### Scenario: Returning student

- **WHEN** the same browser revisits the share link, including after the student session has expired or been cleared
- **THEN** the previously entered school is offered from browser-local storage and can be confirmed or changed

## ADDED Requirements

### Requirement: Remembered student identity

The system SHALL store the student's submitted school and name in the browser's localStorage, SHALL prefill both entry fields from that stored identity on later visits, and SHALL clear the stored identity when the student chooses "Change name".

#### Scenario: Save identity after entry

- **WHEN** a student submits a valid school and name and the lesson opens
- **THEN** the system saves both values in localStorage for later visits

#### Scenario: Prefill on a later visit

- **WHEN** the entry form is shown and localStorage contains a previously saved school and name
- **THEN** both fields are prefilled with those values and can be confirmed or changed before starting the lesson

#### Scenario: Prefill survives session expiry

- **WHEN** the student session has expired or been cleared but localStorage still contains the saved school and name
- **THEN** returning to the share link still prefills both entry fields

#### Scenario: Change name forgets the identity

- **WHEN** the student chooses "Change name"
- **THEN** the student session ends and the saved school and name are removed from localStorage, so the next entry starts empty

#### Scenario: Browser storage unavailable

- **WHEN** localStorage cannot be read or written because of browser privacy settings, quota, or a security error
- **THEN** the entry form remains usable, the lesson can still start, and the student is not shown a storage error

#### Scenario: Invalid stored identity

- **WHEN** localStorage contains malformed or incomplete identity data
- **THEN** the system ignores those stored values and shows the entry form without them

### Requirement: Student identity in the lesson header

The system SHALL display the student's school and display name in the lesson header for the whole lesson.

#### Scenario: Identity shown after entry

- **WHEN** a lesson opens after the student submits a valid school and name
- **THEN** the lesson header shows both the school and the student's name

#### Scenario: Identity stays visible across tabs

- **WHEN** the student switches between lesson tabs
- **THEN** the school and name remain visible in the lesson header

#### Scenario: Long identity values on a phone

- **WHEN** the school or name is at its maximum allowed length on a narrow screen
- **THEN** the lesson header displays both values without causing horizontal scrolling
