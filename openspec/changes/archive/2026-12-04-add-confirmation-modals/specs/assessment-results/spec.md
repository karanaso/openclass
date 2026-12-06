# Spec Delta

## MODIFIED Requirements

### Requirement: Result privacy and deletion

The system SHALL expose an attempt's individual result only to the teacher and to the student who created it, SHALL expose only aggregate non-identifying class statistics to a student, and SHALL let the teacher delete an individual attempt or all attempts for a lesson after confirming through the in-app confirmation dialog.

#### Scenario: Student sees only own result

- **WHEN** a student requests result data
- **THEN** the system returns only attempts tied to that student's current session and lesson, plus aggregated class statistics that identify no other student

#### Scenario: Teacher deletes attempt

- **WHEN** the teacher confirms deletion of an attempt
- **THEN** it is removed from lists, statistics, and exports and cannot be recovered

#### Scenario: Attempt deletion is confirmed first

- **WHEN** the teacher activates delete for a student attempt
- **THEN** the dialog names the student and states that the attempt and its contribution to results will be removed before any deletion request is sent

#### Scenario: Attempt deletion cancelled

- **WHEN** the teacher dismisses the attempt deletion dialog
- **THEN** the attempt remains in the results lists, statistics, and exports
