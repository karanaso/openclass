# Destructive Action Confirmation Specification

## Purpose

Protect teachers from accidentally destroying or replacing data by requiring a clear, accessible in-app confirmation before any severe action runs.

## Requirements

### Requirement: Severe actions require in-app confirmation

The system SHALL present an in-app confirmation dialog before executing a severe action and SHALL NOT send the mutation request until the teacher confirms. Severe actions include deleting a class, deleting a lesson, deleting a student attempt, regenerating lesson content, cancelling processing, regenerating an access number, deleting a resource, revoking a share link, and deleting another account.

#### Scenario: Confirmation precedes the action

- **WHEN** the teacher activates a severe action
- **THEN** a confirmation dialog appears and no data is changed while it is open

#### Scenario: Confirm runs the action once

- **WHEN** the teacher confirms the dialog
- **THEN** the action runs exactly once and the dialog closes after the outcome is known

#### Scenario: Cancel leaves everything unchanged

- **WHEN** the teacher chooses cancel
- **THEN** the dialog closes and the target record, content, or link remains unchanged

#### Scenario: Dismissal is treated as cancel

- **WHEN** the teacher presses Escape, clicks the backdrop, or activates the close control
- **THEN** the action does not run and the target remains unchanged

#### Scenario: Repeated activation is blocked

- **WHEN** the confirmed action is still in progress
- **THEN** the confirm control is disabled and cannot submit the action again

### Requirement: Confirmation explains the consequence

The dialog SHALL name the affected class, lesson, student attempt, resource, access number, share link, or account, and SHALL state what will be removed or replaced before the teacher confirms. The confirm control SHALL use an action-specific label that states what will happen.

#### Scenario: Class deletion warning

- **WHEN** the teacher starts deleting a class
- **THEN** the dialog names the class and states that its lessons, files, and results will be removed and cannot be recovered

#### Scenario: Lesson deletion warning

- **WHEN** the teacher starts deleting a lesson
- **THEN** the dialog names the lesson and states that its generated content and results will be removed

#### Scenario: Student attempt deletion warning

- **WHEN** the teacher starts deleting a student attempt
- **THEN** the dialog names the student and states that the attempt and its contribution to results will be removed

#### Scenario: Regeneration warning

- **WHEN** the teacher starts regenerating a ready lesson or retrying a failed lesson
- **THEN** the dialog states that generated content will be replaced, that manual card and question edits will be discarded, and that the generation may incur AI cost

#### Scenario: Cancellation warning

- **WHEN** the teacher starts cancelling a queued or processing lesson
- **THEN** the dialog states that the in-flight generation will be discarded and no artifacts will be published

#### Scenario: Access-number warning

- **WHEN** the teacher starts regenerating a lesson's access number
- **THEN** the dialog states that the current number will stop working for students

#### Scenario: Share-link warning

- **WHEN** the teacher starts revoking a share link
- **THEN** the dialog states that students using that link will lose access

#### Scenario: Resource deletion warning

- **WHEN** the teacher starts deleting a resource
- **THEN** the dialog names the resource and states that it will no longer appear to students

### Requirement: Confirmation dialog is accessible and localizable

The dialog SHALL expose a programmatic title and description, move focus into the dialog when it opens, restore focus to the trigger when it closes, and present all text in the active locale. When a typed confirmation is required, the confirm control SHALL remain disabled until the entered text matches exactly.

#### Scenario: Screen-reader labelling

- **WHEN** the dialog opens
- **THEN** it has an associated title and description and the destructive action is announced as the dialog's primary action

#### Scenario: Focus handling

- **WHEN** the dialog opens and later closes
- **THEN** focus moves to a control inside the dialog and returns to the element that opened it

#### Scenario: Keyboard operation

- **WHEN** the teacher uses only the keyboard
- **THEN** they can reach cancel and confirm, activate either one, and dismiss the dialog with Escape

#### Scenario: Localized content

- **WHEN** the teacher switches between Greek and English
- **THEN** the dialog title, description, and action labels appear in the active locale

#### Scenario: Typed confirmation mismatch

- **WHEN** an action requires typing a name and the entered text differs from the target
- **THEN** the confirm control stays disabled and the action cannot run

#### Scenario: Action failure stays recoverable

- **WHEN** the confirmed request fails
- **THEN** the dialog reports the failure, keeps the target unchanged, and allows the teacher to retry or cancel
