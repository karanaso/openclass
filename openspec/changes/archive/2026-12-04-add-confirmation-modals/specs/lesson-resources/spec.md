# Spec Delta

## MODIFIED Requirements

### Requirement: Manual resource management

The system SHALL let an authenticated teacher add, edit, and delete resources on a lesson admin page without regenerating the lesson, SHALL require confirmation through the in-app confirmation dialog before deleting a resource, and SHALL allow this for any existing lesson regardless of its processing status.

#### Scenario: Add a resource

- **WHEN** the teacher adds a title and URL on the lesson admin page
- **THEN** the new resource appears in the lesson's resource list and is available to students once the lesson is ready

#### Scenario: Edit a resource

- **WHEN** the teacher changes a resource title, description, or URL and saves
- **THEN** the updated values replace the previous values and are used in the student view

#### Scenario: Delete a resource

- **WHEN** the teacher confirms deletion of an approved or manual resource
- **THEN** the resource is removed from the lesson and no longer appears to students

#### Scenario: Resource deletion is confirmed first

- **WHEN** the teacher activates delete for a resource
- **THEN** the dialog names the resource and states that it will no longer appear to students before any deletion request is sent

#### Scenario: Resource deletion cancelled

- **WHEN** the teacher dismisses the resource deletion dialog
- **THEN** the resource remains in the lesson and remains visible to students according to its current status
