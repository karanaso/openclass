# Spec Delta

## MODIFIED Requirements

### Requirement: Teacher-visible number and regeneration

The system SHALL show the lesson's access number to an authenticated teacher on the lesson admin page and SHALL provide a round refresh control that replaces it with a new unique 9-digit number after confirmation through the in-app confirmation dialog.

#### Scenario: Viewing the number

- **WHEN** the teacher opens the admin page of an existing lesson
- **THEN** the 9-digit number is displayed with a round refresh button next to it

#### Scenario: Regenerating the number

- **WHEN** the teacher activates the refresh button and confirms the dialog
- **THEN** the lesson receives a different unused 9-digit number and the admin page shows the new number

#### Scenario: Dialog warns that the old number stops working

- **WHEN** the teacher activates the refresh button
- **THEN** the dialog states that the current number will stop working for students and no new number is generated until the teacher confirms

#### Scenario: Regeneration cancelled

- **WHEN** the teacher dismisses the regeneration dialog
- **THEN** the lesson keeps its current access number

#### Scenario: Old number stops working

- **WHEN** a lesson's number is regenerated
- **THEN** the previous number no longer resolves to that lesson and the new number does

#### Scenario: Regeneration is scoped to one lesson

- **WHEN** the teacher regenerates one lesson's number
- **THEN** every other lesson keeps its existing number

#### Scenario: Unauthenticated regeneration

- **WHEN** an unauthenticated or non-teacher client attempts to regenerate a number
- **THEN** the system denies the request and the lesson keeps its current number
