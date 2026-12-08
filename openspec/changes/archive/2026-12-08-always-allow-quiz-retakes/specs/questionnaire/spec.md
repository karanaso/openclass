# Spec Delta

## ADDED Requirements

### Requirement: Unlimited retake attempts

The system SHALL allow every student to submit unlimited questionnaire attempts for an available lesson without a teacher-enabled setting. It SHALL preserve every completed attempt for results and statistics and SHALL record at most one attempt per idempotency key.

#### Scenario: Retake allowed

- **WHEN** a student submits a new questionnaire attempt after already completing one
- **THEN** the system stores a new attempt and returns its result

#### Scenario: Earlier attempts preserved

- **WHEN** a student has completed multiple questionnaire attempts for a lesson
- **THEN** every earlier attempt remains stored and continues to count in results and statistics

#### Scenario: Duplicate submit request

- **WHEN** the same submission is retried with the same idempotency key because of a network error
- **THEN** the system records one attempt and returns the same result

#### Scenario: Unlimited retakes

- **WHEN** a student completes any number of questionnaire attempts for the lesson
- **THEN** the system allows another attempt without a retake limit

### Requirement: Retake entry point

The system SHALL show the latest completed questionnaire result when a student reopens the quiz and SHALL offer a Retake action. Choosing Retake SHALL clear the previous answers and start a fresh attempt, but no attempt SHALL be stored until the student submits.

#### Scenario: Reopen a completed quiz

- **WHEN** a student reopens a quiz they have already completed
- **THEN** the latest submitted result is shown with a Retake action and no new attempt is created

#### Scenario: Start a retake

- **WHEN** the student chooses Retake from a completed result
- **THEN** the previous answers are cleared, the quiz starts at the first item, and no attempt is stored yet

#### Scenario: Submit the retake

- **WHEN** the student completes and submits the retake
- **THEN** the system stores it as a new attempt and shows its result

#### Scenario: Leave without submitting a retake

- **WHEN** the student starts a retake and leaves before submitting
- **THEN** no new completed attempt is stored

## MODIFIED Requirements

### Requirement: Completion celebration

The system SHALL play a celebratory animation when a questionnaire submission completes successfully, on every submission including retakes.

#### Scenario: Complete a submission

- **WHEN** the student submits the questionnaire and grading succeeds
- **THEN** a tada or confetti-style celebration animation plays over the result screen

#### Scenario: Reduced motion preference

- **WHEN** the student's device requests reduced motion
- **THEN** no moving particles or large motion play and the result appears immediately with a static celebratory acknowledgment

#### Scenario: Retake completes

- **WHEN** the student submits a retake and grading succeeds
- **THEN** the celebration plays again for the new result

## REMOVED Requirements

### Requirement: Attempt integrity

**Reason**: Retakes are now always available, so the teacher-gated single-attempt limit no longer applies.

**Migration**: Use the "Unlimited retake attempts" requirement for attempt storage and idempotency, and the "Retake entry point" requirement for the result-first retake flow.
