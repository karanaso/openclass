# Spec Delta

## MODIFIED Requirements

### Requirement: Game session start

The system SHALL start a Millionaire session for a student and lesson with a question set ordered from easiest to hardest and a visible score ladder when the student selects the Millionaire mode. When the session cannot start, the system SHALL state the specific cause and the recovery action instead of showing a generic unavailable-content message.

#### Scenario: Start a game

- **WHEN** a student with a recorded name selects Millionaire from the lesson's game modes and starts
- **THEN** the system creates a Millionaire attempt and shows the first question with four answer options and the ladder

#### Scenario: No published game set

- **WHEN** the lesson has no published game question set
- **THEN** the Millionaire mode reports that this lesson has no game yet and no session is created

#### Scenario: Student session no longer valid

- **WHEN** the start request is rejected because the student session is missing, expired, or no longer matches the share link
- **THEN** the game explains that the student must re-enter their name, offers one action back to the share link's name entry, and no session is created

#### Scenario: Lesson not ready

- **WHEN** the start request is rejected because the lesson is not currently published as ready
- **THEN** the game says the lesson is still being prepared, offers a retry, and rechecks the lesson's available content

#### Scenario: Unexpected start failure

- **WHEN** the start request fails because of a server error or a network failure
- **THEN** the game shows a retryable error that does not claim the content is missing, and the start action remains available

### Requirement: Game tab reflects current availability

The Millionaire mode SHALL stop presenting a start action after the server reports that the lesson has no game set, while leaving the other available game modes usable.

#### Scenario: No game set discovered on start

- **WHEN** a Millionaire start attempt reports that the lesson has no game questions
- **THEN** the lesson view stops offering the Millionaire mode without hiding game modes that remain available

#### Scenario: Readiness failure is temporary

- **WHEN** a Millionaire start attempt reports that the lesson is not ready and the student retries after it becomes ready
- **THEN** Millionaire starts normally without a page reload
