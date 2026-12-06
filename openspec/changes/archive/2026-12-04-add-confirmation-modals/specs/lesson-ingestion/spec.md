# Spec Delta

## MODIFIED Requirements

### Requirement: Retry and cancellation

The system SHALL let the teacher retry a failed lesson and SHALL let the teacher cancel a lesson that is still queued or processing after confirmation through the in-app confirmation dialog.

#### Scenario: Retry failed lesson

- **WHEN** the teacher retries a failed lesson
- **THEN** a new processing job is queued and the previous failure is preserved until the new attempt completes

#### Scenario: Cancel queued lesson

- **WHEN** the teacher confirms cancellation of a queued lesson
- **THEN** the job is removed from the queue and the lesson is marked cancelled without generated artifacts

#### Scenario: Cancellation is confirmed first

- **WHEN** the teacher activates cancel for a queued or processing lesson
- **THEN** the dialog states that the in-flight generation will be discarded before any cancellation request is sent

#### Scenario: Cancellation dismissed

- **WHEN** the teacher dismisses the cancellation dialog
- **THEN** the lesson keeps its current status and its job continues unless it had already finished
