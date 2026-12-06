# Spec Delta

## MODIFIED Requirements

### Requirement: Class deletion

The system SHALL require explicit confirmation through the in-app confirmation dialog before deleting a class, and deletion SHALL remove the class, its lessons, generated artifacts, uploaded files, attempts, and share links.

#### Scenario: Confirmation names the class and cascade

- **WHEN** the teacher activates delete for a class
- **THEN** the dialog names that class and states that its lessons, files, and results will be removed and cannot be recovered

#### Scenario: Confirmed deletion cascades

- **WHEN** the teacher confirms deletion of a class containing lessons
- **THEN** the class and its dependent records, uploads, generated media, and attempts are removed, and storage cleanup is scheduled

#### Scenario: Deletion cancelled

- **WHEN** the teacher dismisses the confirmation
- **THEN** the class and its lessons remain unchanged

#### Scenario: Deletion during processing

- **WHEN** the teacher deletes a class while one of its lessons is processing
- **THEN** the system cancels or discards pending jobs for those lessons and no artifacts are published afterward

## ADDED Requirements

### Requirement: Lesson deletion

The system SHALL require confirmation through the in-app confirmation dialog before deleting an individual lesson, and deletion SHALL remove the lesson, its generated artifacts, uploaded file, attempts, share links, and access number.

#### Scenario: Confirmed lesson deletion

- **WHEN** the teacher confirms deletion of a lesson
- **THEN** the lesson and its dependent content are removed and the lesson no longer appears in its class

#### Scenario: Lesson deletion cancelled

- **WHEN** the teacher dismisses the lesson deletion dialog
- **THEN** the lesson and all of its content remain unchanged

#### Scenario: Deleting a processing lesson

- **WHEN** the teacher deletes a lesson that is queued or processing
- **THEN** pending jobs for that lesson are cancelled or discarded and no artifacts are published afterward
