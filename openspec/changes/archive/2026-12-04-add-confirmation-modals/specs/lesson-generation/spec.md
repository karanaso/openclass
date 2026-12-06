# Spec Delta

## MODIFIED Requirements

### Requirement: Retry and idempotent regeneration

The system SHALL retry transient generation failures with backoff, SHALL require confirmation through the in-app confirmation dialog before a teacher starts regeneration or retry, and SHALL replace a lesson's artifacts, including its summary, only after a complete new generation succeeds.

#### Scenario: Transient failure retried

- **WHEN** an AI request fails with a retryable error
- **THEN** the system retries up to the configured limit before marking the job failed

#### Scenario: Regeneration requires confirmation

- **WHEN** the teacher activates regenerate for a ready lesson
- **THEN** the dialog states that generated content will be replaced, manual card and question edits will be discarded, and generation may incur AI cost, and no job starts until the teacher confirms

#### Scenario: Retry requires confirmation

- **WHEN** the teacher activates retry for a failed lesson
- **THEN** the dialog explains the replacement and cost consequences and no new job starts until the teacher confirms

#### Scenario: Regeneration cancelled

- **WHEN** the teacher dismisses the regeneration or retry dialog
- **THEN** no job is queued and the lesson keeps its current artifacts and status

#### Scenario: Regeneration keeps previous version until ready

- **WHEN** the teacher confirms regeneration of a ready lesson
- **THEN** the existing artifacts and summary remain available until the replacement generation is validated and committed
